/** Bridge between pure policy and live DSH LLM/Agent/Session services. */
import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import { parentAgentOptionsForDelegation } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-session-projection'
import {
  ROLE_IDS,
  RouterError,
  resolveRoute,
  routeTable,
  type CapabilityCatalog,
  type LaneId,
  type RoleId,
  type Route,
  type RouteDecision,
  type RouteTable,
  type RouterConfig,
  type RiskLevel,
  type TierId,
} from '../policy.js'
import type { HostPolicyProjectionHandle } from './projections.js'
import { hostPolicyOf } from './projections.js'

export interface CapabilityResolution {
  readonly catalog: CapabilityCatalog
  readonly unresolved: readonly {
    readonly provider: string
    readonly model: string
    readonly message: string
  }[]
}

type CapabilityRoute = { readonly provider: string; readonly model: string }

function collectRoutes(config: RouterConfig): CapabilityRoute[] {
  const routes = new Map<string, CapabilityRoute>()
  const remember = (route: CapabilityRoute): void => {
    routes.set(`${route.provider}\u0000${route.model}`, { provider: route.provider, model: route.model })
  }
  for (const lane of ['codex', 'flash'] as const) remember(config.slots[lane])
  for (const tier of Object.values(config.tiers)) {
    for (const role of ROLE_IDS) {
      const binding = tier.roles[role]
      if (binding.mode === 'fixed') remember(binding.route)
    }
    for (const escalation of tier.escalations) {
      const slot = config.slots[escalation.lane]
      remember(slot)
    }
  }
  return [...routes.values()]
}

/** Resolve every configured exact model once, retaining failures as diagnostics. */
export async function resolveCapabilities(
  ctx: Context,
  config: RouterConfig,
  signal?: AbortSignal,
  extraRoutes: readonly CapabilityRoute[] = [],
): Promise<CapabilityResolution> {
  const routes = new Map<string, CapabilityRoute>()
  for (const route of [...collectRoutes(config), ...extraRoutes]) {
    routes.set(`${route.provider}\u0000${route.model}`, { provider: route.provider, model: route.model })
  }
  const catalog: Record<string, Record<string, { available: boolean; efforts: string[]; inputModalities?: string[]; contextWindow?: number }>> = {}
  const unresolved: { provider: string; model: string; message: string }[] = []
  for (const route of routes.values()) {
    try {
      const info = await ctx.llm.resolveModelInfo(route.provider, route.model, signal)
      const efforts = info.reasoning?.efforts.map(effort => effort.id) ?? []
      catalog[route.provider] ??= {}
      catalog[route.provider][route.model] = {
        available: true,
        efforts: [...efforts],
        ...info.inputModalities === undefined ? {} : { inputModalities: [...info.inputModalities] },
        ...info.context === undefined ? {} : { contextWindow: info.context.contextWindow },
      }
    } catch (error) {
      if (signal?.aborted) throw error
      catalog[route.provider] ??= {}
      catalog[route.provider][route.model] = { available: false, efforts: [] }
      unresolved.push({
        provider: route.provider,
        model: route.model,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return { catalog, unresolved }
}

/** Resolve the parent's exact effective route through the live adapter. */
export async function resolveParentRoute(ctx: Context, agent: Agent, signal?: AbortSignal): Promise<Route> {
  const parent = parentAgentOptionsForDelegation(agent)
  if (parent.provider === undefined || parent.model === undefined) {
    throw new RouterError('TEAM_PARENT_ROUTE_REQUIRED', 'the parent Agent has no exact provider/model route')
  }
  const effective = await ctx.llm.resolveCallConfig({
    provider: parent.provider,
    model: parent.model,
    ...parent.reasoningEffort === undefined ? {} : { reasoningEffort: parent.reasoningEffort },
  }, signal)
  if (effective.reasoningEffort === undefined) {
    throw new RouterError(
      'TEAM_EFFORT_REQUIRED',
      `parent route "${parent.provider}/${parent.model}" has no explicit or adapter-default reasoning effort`,
    )
  }
  return {
    provider: effective.provider,
    model: effective.model,
    reasoningEffort: String(effective.reasoningEffort),
  }
}

export interface LiveDecisionInput {
  readonly ctx: Context
  readonly config: RouterConfig
  readonly capabilities: CapabilityCatalog
  readonly agent: Agent
  readonly hostPolicyHandle: HostPolicyProjectionHandle
  readonly tierId: TierId
  readonly role: RoleId
  readonly risk?: RiskLevel
  readonly policyRevision: number
  readonly decisionId?: string
  readonly signal?: AbortSignal
  readonly parentRoute?: Route
}

/** Resolve, authorize and live-preflight one route decision. */
export async function resolveLiveDecision(input: LiveDecisionInput): Promise<RouteDecision> {
  const parentRoute = input.parentRoute ?? await resolveParentRoute(input.ctx, input.agent, input.signal)
  const decision = resolveRoute({
    config: input.config,
    tierId: input.tierId,
    role: input.role,
    risk: input.risk,
    capabilities: input.capabilities,
    hostPolicy: hostPolicyOf(input.hostPolicyHandle, input.agent.session),
    parentRoute,
    policyRevision: input.policyRevision,
    decisionId: input.decisionId ?? `decision-${randomUUID()}`,
  })
  const effective = await input.ctx.llm.resolveCallConfig({
    provider: decision.route.provider,
    model: decision.route.model,
    reasoningEffort: ReasoningEffortId(decision.route.reasoningEffort),
  }, input.signal)
  const effectiveEffort = effective.reasoningEffort === undefined
    ? undefined
    : String(effective.reasoningEffort)
  if (effectiveEffort === undefined) {
    throw new RouterError(
      'TEAM_EFFORT_REQUIRED',
      `model "${decision.route.provider}/${decision.route.model}" did not accept an explicit reasoning effort`,
    )
  }
  return {
    ...decision,
    route: {
      provider: effective.provider,
      model: effective.model,
      reasoningEffort: effectiveEffort,
    },
  }
}

/** Build the live read-only route table; one unavailable route is a hard diagnostic. */
export async function resolveLiveRouteTable(input: {
  readonly ctx: Context
  readonly config: RouterConfig
  readonly capabilities: CapabilityCatalog
  readonly agent: Agent
  readonly hostPolicyHandle: HostPolicyProjectionHandle
  readonly tierId: TierId
  readonly policyRevision: number
  readonly signal?: AbortSignal
}): Promise<RouteTable> {
  let parentRoute: Route | undefined
  try {
    parentRoute = await resolveParentRoute(input.ctx, input.agent, input.signal)
  } catch {
    // Per-role diagnostics below distinguish an inherit/parent-only refusal
    // from an otherwise valid policy route.
    parentRoute = undefined
  }
  return routeTable({
    config: input.config,
    tierId: input.tierId,
    capabilities: input.capabilities,
    hostPolicy: hostPolicyOf(input.hostPolicyHandle, input.agent.session),
    parentRoute,
    policyRevision: input.policyRevision,
  })
}

/** Human-readable diagnostic used by tools and settings-facing status. */
export function routeErrorEnvelope(error: unknown): { code: string; message: string } {
  if (error instanceof RouterError) return { code: error.code, message: error.message }
  return {
    code: 'TEAM_ROUTE_PREFLIGHT_FAILED',
    message: error instanceof Error ? error.message : String(error),
  }
}

/** Lane of a route for AU weighting. */
export function laneOf(config: RouterConfig, route: Pick<Route, 'provider' | 'model'>): LaneId | null {
  for (const lane of ['codex', 'flash'] as const) {
    const slot = config.slots[lane]
    if (slot.provider === route.provider && slot.model === route.model) return lane
  }
  return null
}
