/** Shared Host routing service for third-party team/member adapters. */
import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { Service } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-session-projection'
import type { PluginConfig } from '../config.js'
import { routerConfigFrom } from '../config.js'
import {
  ROLE_IDS,
  RouterError,
  type LaneId,
  type RoleBinding,
  type RoleId,
  type Route,
  type RiskLevel,
  type RouterConfig,
  type TierId,
} from '../policy.js'
import type { BudgetLedger, LedgerSnapshot } from '../ledger.js'
import { resolveCapabilities, resolveLiveDecision, resolveParentRoute } from './router.js'
import type { SessionPolicyRuntime } from './session-policy.js'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Shared heterogeneous route decisions for Team Presets, Agency and other adapters. */
    heteroModelRouter: HeteroModelRouterService
  }
}

export interface TeamPresetMemberRouteRequest {
  readonly teamId: string
  readonly memberId?: string
  readonly memberName?: string
  readonly role?: RoleId
  readonly risk?: RiskLevel
  /** fixed preserves the member's explicit route; inherit uses the parent; policy uses the active tier. */
  readonly binding: RoleBinding['mode']
  readonly requestedRoute?: Route
  readonly parentAgent: Agent
  readonly tierId?: TierId
  readonly signal?: AbortSignal
}

export interface TeamPresetMemberRouteDecision {
  readonly kind: 'team-preset-route'
  readonly decisionId: string
  readonly teamId: string
  readonly memberId?: string
  readonly memberName?: string
  readonly tier: TierId
  readonly role: RoleId
  readonly lane: LaneId | null
  readonly bindingMode: RoleBinding['mode']
  readonly route: Route
  readonly predictedAU: number
  readonly policyRevision: number
  readonly costModelVersion: string
  readonly warnings: readonly string[]
  readonly requiresRuntimeRevalidation: true
}

/** Infer one of the four policy roles from a member's stable id/name. */
export function roleForMember(memberId = '', memberName = ''): RoleId {
  const text = `${memberId} ${memberName}`.toLowerCase()
  if (/(review|audit|qa|quality|test)/u.test(text)) return 'reviewer'
  if (/(architect|design|lead|principal|system)/u.test(text)) return 'architect'
  if (/(scout|research|search|analyst|investigat)/u.test(text)) return 'scout'
  return 'builder'
}

function assertRole(role: string): asserts role is RoleId {
  if (!ROLE_IDS.includes(role as RoleId)) throw new RouterError('TEAM_ROLE_UNKNOWN', `unknown adapter role "${role}"`)
}

function configWithBinding(base: RouterConfig, tierId: TierId, role: RoleId, binding: RoleBinding): RouterConfig {
  const tiers = structuredClone(base.tiers)
  ;(tiers[tierId].roles as Record<RoleId, RoleBinding>)[role] = binding
  return { ...base, tiers }
}

/** Stable `ctx.heteroModelRouter` service used by external adapters. */
export class HeteroModelRouterService extends Service {
  constructor(
    ctx: Context,
    private readonly deps: {
      readonly readConfig: () => PluginConfig
      readonly sessionPolicy: SessionPolicyRuntime
      readonly ledger: BudgetLedger
      readonly policyRevision: () => number
    },
  ) {
    super(ctx, 'heteroModelRouter')
  }

  /**
   * Resolve one Team Presets member route without starting anything.
   * The caller still owns member snapshot persistence, its native lifecycle and
   * its use of `startActivation`; this service only returns a live-preflighted
   * exact route and audit fields.
   */
  async resolveTeamPresetMember(request: TeamPresetMemberRouteRequest): Promise<TeamPresetMemberRouteDecision> {
    if (request.teamId.trim() === '') throw new RouterError('TEAM_CONFIG_INVALID', 'teamId must be non-empty')
    const role = request.role ?? roleForMember(request.memberId, request.memberName)
    assertRole(role)
    const tierId = request.tierId ?? this.deps.sessionPolicy.tierFor(request.parentAgent).tier
    const base = routerConfigFrom(this.deps.readConfig())
    let binding: RoleBinding
    if (request.binding === 'inherit') {
      binding = { mode: 'inherit' }
    } else if (request.binding === 'fixed') {
      if (request.requestedRoute === undefined) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'fixed Team Presets binding requires requestedRoute')
      }
      if (request.requestedRoute.reasoningEffort.trim() === '') {
        throw new RouterError('TEAM_EFFORT_REQUIRED', 'fixed Team Presets binding requires an explicit reasoning effort')
      }
      binding = { mode: 'fixed', route: { ...request.requestedRoute } }
    } else if (request.binding === 'policy') {
      const existing = base.tiers[tierId].roles[role]
      binding = existing.mode === 'policy' ? { ...existing } : { mode: 'policy', lane: 'flash' }
    } else {
      throw new RouterError('TEAM_CONFIG_INVALID', `unknown Team Presets binding "${String(request.binding)}"`)
    }
    const routerConfig = configWithBinding(base, tierId, role, binding)
    const parentRoute = await resolveParentRoute(this.ctx, request.parentAgent, request.signal)
    const extraRoutes = binding.mode === 'fixed' ? [binding.route] : [parentRoute]
    const capabilities = await resolveCapabilities(this.ctx, routerConfig, request.signal, extraRoutes)
    const decision = await resolveLiveDecision({
      ctx: this.ctx,
      config: routerConfig,
      capabilities: capabilities.catalog,
      agent: request.parentAgent,
      hostPolicyHandle: this.deps.sessionPolicy.hostPolicyProjection,
      tierId,
      role,
      risk: request.risk,
      policyRevision: this.deps.policyRevision(),
      decisionId: `team-preset-${randomUUID()}`,
      signal: request.signal,
      parentRoute,
    })
    return {
      kind: 'team-preset-route',
      decisionId: decision.decisionId,
      teamId: request.teamId,
      ...request.memberId === undefined ? {} : { memberId: request.memberId },
      ...request.memberName === undefined ? {} : { memberName: request.memberName },
      tier: tierId,
      role,
      lane: decision.lane,
      bindingMode: decision.bindingMode,
      route: decision.route,
      predictedAU: decision.predictedAU,
      policyRevision: decision.policyRevision,
      costModelVersion: decision.costModelVersion,
      warnings: [
        ...decision.warnings,
        ...capabilities.unresolved.map(item => `${item.provider}/${item.model}: ${item.message}`),
        'The adapter must revalidate the returned route at its creation seam; this decision does not start an Agent.',
      ],
      requiresRuntimeRevalidation: true,
    }
  }

  /** Read the root ledger snapshot for adapter-side diagnostics. */
  async ledgerSnapshot(rootTaskId: string): Promise<LedgerSnapshot | undefined> {
    return this.deps.ledger.snapshot(rootTaskId)
  }
}
