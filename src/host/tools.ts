/** Model-facing tools: team_routes, team_delegate and the auxiliary team_tier. */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { ReasoningEffortId, ToolCallId } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import { delegationDepthOf } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-subagent'
import { defineTool, type ToolDefinition } from '@deepseek-ai/dsh-tools'
import { randomUUID } from 'node:crypto'
import type { BudgetLedger, LedgerSnapshot } from '../ledger.js'
import { type PluginConfig } from '../config.js'
import {
  ROLE_IDS,
  RouterError,
  buildAgencyTeamArguments,
  type RoleId,
  type Route,
  type RiskLevel,
  type TierId,
} from '../policy.js'
import { WORKER_PRESET_ID } from './presets.js'
import { resolveCapabilities, resolveLiveDecision, resolveLiveRouteTable, resolveParentRoute, routeErrorEnvelope } from './router.js'
import type { DispatchMonitor } from './dispatch.js'
import type { SessionPolicyRuntime } from './session-policy.js'

export interface RouterToolDeps {
  readonly ctx: Context
  readonly ledger: BudgetLedger
  readonly monitor: DispatchMonitor
  readonly sessionPolicy: SessionPolicyRuntime
  readonly readConfig: () => PluginConfig
  readonly policyRevision: () => number
}

function rootSessionIdOf(ctx: Context, agent: Agent): string {
  let session = agent.session
  const seen = new Set<string>()
  while (session.header.origin === 'subagent' && session.header.parentSession !== undefined) {
    const parentId = String(session.header.parentSession)
    if (seen.has(parentId)) break
    seen.add(parentId)
    const parent = ctx.sessions.get(session.header.parentSession)
    if (parent === undefined) break
    session = parent
  }
  return String(session.id)
}

function assertAgent(execAgent: Agent | undefined): Agent {
  if (execAgent === undefined) {
    throw new RouterError('TEAM_CONFIG_INVALID', 'this tool requires a calling Agent')
  }
  return execAgent
}

function routeObject(route: Route): { provider: string; model: string; reasoningEffort: string } {
  return { provider: route.provider, model: route.model, reasoningEffort: route.reasoningEffort }
}

function budgetObject(snapshot: LedgerSnapshot | undefined): Record<string, unknown> | undefined {
  if (snapshot === undefined) return undefined
  return {
    budgetAU: snapshot.budgetAU,
    spentAU: snapshot.spentAU,
    unknownAU: snapshot.unknownAU,
    reservedAU: snapshot.reservedAU,
    observedSpentAU: snapshot.observedSpentAU,
    observedUnknownCalls: snapshot.observedUnknownCalls,
    committedAU: snapshot.committedAU,
    remainingAU: snapshot.remainingAU,
    activeChildren: snapshot.activeChildren,
    activeObservedChildren: snapshot.activeObservedChildren,
    maxActiveChildren: snapshot.maxActiveChildren,
  }
}

const ROUTE_TABLE_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', required: true },
    tier: { type: 'string' },
    tierName: { type: 'string' },
    rootRoute: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: { type: 'string', required: true },
        model: { type: 'string', required: true },
        reasoningEffort: { type: 'string', required: true },
      },
    },
    maxActiveChildren: { type: 'number' },
    roles: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          role: { type: 'string', required: true },
          lane: { type: 'string' },
          bindingMode: { type: 'string' },
          route: {
            type: 'object',
            additionalProperties: false,
            properties: {
              provider: { type: 'string', required: true },
              model: { type: 'string', required: true },
              reasoningEffort: { type: 'string', required: true },
            },
          },
          predictedAU: { type: 'number' },
          error: {
            type: 'object',
            additionalProperties: false,
            properties: {
              code: { type: 'string', required: true },
              message: { type: 'string', required: true },
            },
          },
        },
      },
    },
    role: { type: 'string' },
    lane: { type: 'string' },
    bindingMode: { type: 'string' },
    route: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: { type: 'string', required: true },
        model: { type: 'string', required: true },
        reasoningEffort: { type: 'string', required: true },
      },
    },
    predictedAU: { type: 'number' },
    error: {
      type: 'object',
      additionalProperties: false,
      properties: {
        code: { type: 'string', required: true },
        message: { type: 'string', required: true },
      },
    },
    plan: {
      type: 'object',
      additionalProperties: false,
      properties: {
        unit: { type: 'string', required: true },
        kind: { type: 'string', required: true },
        status: { type: 'string', required: true },
        costModelVersion: { type: 'string', required: true },
        estimates: {
          type: 'object',
          additionalProperties: false,
          properties: {
            quality: { type: 'number', required: true },
            default: { type: 'number', required: true },
            economy: { type: 'number', required: true },
          },
        },
        monotonic: { type: 'boolean', required: true },
      },
    },
    budget: {
      type: 'object',
      additionalProperties: false,
      properties: {
        budgetAU: { type: 'number', required: true },
        spentAU: { type: 'number', required: true },
        unknownAU: { type: 'number', required: true },
        reservedAU: { type: 'number', required: true },
        observedSpentAU: { type: 'number', required: true },
        observedUnknownCalls: { type: 'number', required: true },
        committedAU: { type: 'number', required: true },
        remainingAU: { type: 'number', required: true },
        activeChildren: { type: 'number', required: true },
        activeObservedChildren: { type: 'number', required: true },
        maxActiveChildren: { type: 'number', required: true },
      },
    },
    unresolved: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          provider: { type: 'string', required: true },
          model: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    requiresRuntimeRevalidation: { type: 'boolean', required: true },
  },
} as const

const DELEGATE_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', required: true },
    name: { type: 'string', required: true },
    dispatchId: { type: 'string', required: true },
    leaseId: { type: 'string', required: true },
    role: { type: 'string', required: true },
    tier: { type: 'string', required: true },
    policyRevision: { type: 'number', required: true },
    predictedAU: { type: 'number', required: true },
    route: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: { type: 'string', required: true },
        model: { type: 'string', required: true },
        reasoningEffort: { type: 'string', required: true },
      },
      required: true,
    },
    budget: {
      type: 'object',
      additionalProperties: false,
      properties: {
        budgetAU: { type: 'number', required: true },
        spentAU: { type: 'number', required: true },
        unknownAU: { type: 'number', required: true },
        reservedAU: { type: 'number', required: true },
        observedSpentAU: { type: 'number', required: true },
        observedUnknownCalls: { type: 'number', required: true },
        committedAU: { type: 'number', required: true },
        remainingAU: { type: 'number', required: true },
        activeChildren: { type: 'number', required: true },
        activeObservedChildren: { type: 'number', required: true },
        maxActiveChildren: { type: 'number', required: true },
      },
    },
    note: { type: 'string', required: true },
  },
} as const

const AGENCY_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', required: true },
    leaseId: { type: 'string', required: true },
    dispatchId: { type: 'string', required: true },
    team: { type: 'string', required: true },
    report: { type: 'string', required: true },
    assignments: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          expert: { type: 'string', required: true },
          role: { type: 'string', required: true },
          route: {
            type: 'object',
            additionalProperties: false,
            properties: {
              provider: { type: 'string', required: true },
              model: { type: 'string', required: true },
              reasoningEffort: { type: 'string', required: true },
            },
          },
          predictedAU: { type: 'number', required: true },
        },
      },
    },
    predictedAU: { type: 'number', required: true },
    slotCount: { type: 'number', required: true },
    budget: {
      type: 'object',
      additionalProperties: false,
      properties: {
        budgetAU: { type: 'number', required: true },
        spentAU: { type: 'number', required: true },
        unknownAU: { type: 'number', required: true },
        reservedAU: { type: 'number', required: true },
        observedSpentAU: { type: 'number', required: true },
        observedUnknownCalls: { type: 'number', required: true },
        committedAU: { type: 'number', required: true },
        remainingAU: { type: 'number', required: true },
        activeChildren: { type: 'number', required: true },
        activeObservedChildren: { type: 'number', required: true },
        maxActiveChildren: { type: 'number', required: true },
      },
    },
    note: { type: 'string', required: true },
  },
} as const

const TIER_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', required: true },
    tier: { type: 'string', required: true },
    applied: { type: 'boolean', required: true },
    rootRoute: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: { type: 'string', required: true },
        model: { type: 'string', required: true },
        reasoningEffort: { type: 'string', required: true },
      },
    },
    note: { type: 'string', required: true },
  },
} as const

function validateChildName(name: string | undefined): string | undefined {
  if (name === undefined) return undefined
  if (!/^[a-z][a-z0-9-]{0,31}$/u.test(name) || name === 'lead') {
    throw new RouterError('TEAM_CONFIG_INVALID', 'name must be 1-32 lower-case letters/digits/hyphens, start with a letter, and not be "lead"')
  }
  return name
}

function shortLabel(task: string, description: string | undefined): string {
  const source = description?.trim() || task.trim().split(/\r?\n/u)[0] || 'hetero delegation'
  return source.length <= 80 ? source : `${source.slice(0, 77)}...`
}

/** Register the router tools on the owning host context. */
export async function registerRouterTools(deps: RouterToolDeps): Promise<() => void> {
  const { ctx } = deps
  const definitions: ToolDefinition[] = []

  const routesTool = defineTool({
    name: 'team_routes',
    description: 'Read the active heterogeneous model tier and the exact provider/model/reasoning-effort route for each role. '
      + 'The result is a preflight decision, not permission to dispatch; every delegation revalidates Host policy and live model capability.',
    parameters: {
      tier: {
        type: 'string',
        enum: ['quality', 'default', 'economy'],
        description: 'Optional tier to inspect instead of the current Session tier.',
      },
      role: {
        type: 'string',
        enum: [...ROLE_IDS],
        description: 'Optional role to return as a single detailed row.',
      },
    },
    output: {
      schema: ROUTE_TABLE_OUTPUT as any,
      render: (_args, value) => {
        const detail = value as {
          tier?: string
          role?: string
          kind?: string
          route?: { provider: string; model: string; reasoningEffort: string }
          error?: { code: string; message: string }
          roles?: readonly { role: string; route?: unknown; error?: { code: string; message: string } }[]
        }
        if (detail.kind === 'route-detail') {
          if (detail.route !== undefined) {
            return [{ type: 'text', text: `${detail.tier ?? 'current'}/${detail.role ?? 'role'}: ${detail.route.provider}/${detail.route.model}/${detail.route.reasoningEffort}` }]
          }
          return [{ type: 'text', text: `${detail.tier ?? 'current'}/${detail.role ?? 'role'}: ${detail.error?.code ?? 'TEAM_ROUTE_UNAVAILABLE'}: ${detail.error?.message ?? 'no route was returned'}` }]
        }
        const rows = detail.roles ?? []
        const errors = rows.filter(row => row.error !== undefined)
        return [{
          type: 'text',
          text: `route table for ${detail.tier ?? 'current tier'}: ${String(rows.length - errors.length)}/${String(rows.length)} roles resolved`
            + (errors.length === 0 ? '' : `; ${errors.map(row => `${row.role}=${row.error?.code ?? 'error'}`).join(', ')}`),
        }]
      },
      presentationMeta: (_args, value) => ({ kind: (value as { kind?: string }).kind ?? 'route-table' }),
    },
    isConcurrencySafe: () => true,
    async execute(rawArgs, exec) {
      const agent = assertAgent(exec.agent)
      const args = rawArgs as { tier?: TierId; role?: RoleId }
      const config = deps.readConfig()
      const tier = args.tier ?? deps.sessionPolicy.tierFor(agent).tier
      const routerConfig = {
        slots: config.slots,
        tiers: config.tiers,
        costModel: config.costModel,
        roleWorkloads: config.roleWorkloads,
      }
      try {
        const capabilities = await resolveCapabilities(ctx, routerConfig, exec.signal)
        const table = await resolveLiveRouteTable({
          ctx,
          config: routerConfig,
          capabilities: capabilities.catalog,
          agent,
          hostPolicyHandle: deps.sessionPolicy.hostPolicyProjection,
          tierId: tier,
          policyRevision: deps.policyRevision(),
          signal: exec.signal,
        })
        const budget = await deps.ledger.snapshot(rootSessionIdOf(ctx, agent))
        if (args.role !== undefined) {
          const row = table.roles.find(candidate => candidate.role === args.role)
          if (row === undefined) throw new RouterError('TEAM_ROLE_UNKNOWN', `unknown role "${args.role}"`)
          return {
            kind: 'route-detail',
            tier: table.tier,
            role: row.role,
            lane: row.lane ?? 'unmapped',
            ...row.bindingMode === null ? {} : { bindingMode: row.bindingMode },
            ...row.route === null ? {} : { route: routeObject(row.route) },
            ...row.predictedAU === null ? {} : { predictedAU: row.predictedAU },
            ...row.error === null ? {} : { error: row.error },
            maxActiveChildren: table.maxActiveChildren,
            unresolved: capabilities.unresolved,
            warnings: table.warnings,
            requiresRuntimeRevalidation: true,
            ...budget === undefined ? {} : { budget: budgetObject(budget) },
          }
        }
        return {
          kind: 'route-table',
          tier: table.tier,
          tierName: table.tierName,
          rootRoute: routeObject(table.rootRoute),
          maxActiveChildren: table.maxActiveChildren,
          roles: table.roles.map(row => ({
            role: row.role,
            lane: row.lane ?? 'unmapped',
            ...row.bindingMode === null ? {} : { bindingMode: row.bindingMode },
            ...row.route === null ? {} : { route: routeObject(row.route) },
            ...row.predictedAU === null ? {} : { predictedAU: row.predictedAU },
            ...row.error === null ? {} : { error: row.error },
          })),
          plan: {
            unit: table.plan.unit,
            kind: table.plan.kind,
            status: table.plan.status,
            costModelVersion: table.plan.costModelVersion,
            estimates: { ...table.plan.estimates },
            monotonic: table.plan.monotonic,
          },
          unresolved: capabilities.unresolved,
          warnings: table.warnings,
          requiresRuntimeRevalidation: true,
          ...budget === undefined ? {} : { budget: budgetObject(budget) },
        }
      } catch (error) {
        if (error instanceof RouterError) throw error
        const envelope = routeErrorEnvelope(error)
        throw new RouterError('TEAM_CONFIG_INVALID', `${envelope.code}: ${envelope.message}`, { cause: error })
      }
    },
  })
  definitions.push(routesTool)

  const delegateTool = defineTool({
    name: 'team_delegate',
    description: 'Delegate one self-contained task to a managed child using this Session tier\'s role route. '
      + 'The call atomically reserves budget and capacity before starting the native spawn activation. '
      + 'It returns as soon as the child is accepted; the native completion notice delivers its result.',
    parameters: {
      role: {
        type: 'string',
        enum: [...ROLE_IDS],
        required: true,
        description: 'scout, builder, architect or reviewer. The role selects lane, effort and prior workload.',
      },
      task: {
        type: 'string',
        required: true,
        description: 'Complete self-contained task. The child does not see this conversation unless the backend explicitly inherits context.',
      },
      description: {
        type: 'string',
        description: 'Short task label for display; defaults to the first task line.',
      },
      name: {
        type: 'string',
        description: 'Optional unique child name: lower-case letters/digits/hyphens, starting with a letter, at most 32 characters.',
      },
      risk: {
        type: 'string',
        enum: ['normal', 'high', 'critical'],
        description: 'Risk used for configured review escalation; defaults to normal.',
      },
    },
    output: {
      schema: DELEGATE_OUTPUT as any,
      render: (_args, value) => {
        const result = value as { name: string; route: { provider: string; model: string; reasoningEffort: string } }
        return [{ type: 'text', text: `started ${result.name} on ${result.route.provider}/${result.route.model}/${result.route.reasoningEffort}` }]
      },
      presentationMeta: (_args, value) => ({ kind: 'activation', name: (value as { name: string }).name }),
    },
    isConcurrencySafe: () => true,
    async execute(rawArgs, exec) {
      const agent = assertAgent(exec.agent)
      const args = rawArgs as { role: RoleId; task: string; description?: string; name?: string; risk?: RiskLevel }
      const config = deps.readConfig()
      const depth = delegationDepthOf(agent)
      if (depth >= config.delegation.maxDepth) {
        throw new RouterError(
          'TEAM_CONFIG_INVALID',
          `delegation depth ${String(depth)} reached the configured maximum ${String(config.delegation.maxDepth)}; carry out the work directly`,
        )
      }
      const tierState = deps.sessionPolicy.tierFor(agent)
      const routerConfig = {
        slots: config.slots,
        tiers: config.tiers,
        costModel: config.costModel,
        roleWorkloads: config.roleWorkloads,
      }
      const capabilities = await resolveCapabilities(ctx, routerConfig, exec.signal)
      const decision = await resolveLiveDecision({
        ctx,
        config: routerConfig,
        capabilities: capabilities.catalog,
        agent,
        hostPolicyHandle: deps.sessionPolicy.hostPolicyProjection,
        tierId: tierState.tier,
        role: args.role,
        risk: args.risk,
        policyRevision: deps.policyRevision(),
        signal: exec.signal,
      })
      const rootTaskId = rootSessionIdOf(ctx, agent)
      const dispatchId = `dispatch-${randomUUID()}`
      const idempotencyKey = `${rootTaskId}\u0000${String(exec.rootCallId)}\u0000${String(exec.callId)}`
      const reservation = await deps.ledger.reserve({
        idempotencyKey,
        rootTaskId,
        sessionId: String(agent.session.id),
        dispatchId,
        role: args.role,
        tier: tierState.tier,
        policyRevision: deps.policyRevision(),
        costModelVersion: decision.costModelVersion,
        route: decision.route,
        predictedAU: decision.predictedAU,
        budgetAU: config.budget.rootBudgetAU,
        maxActiveChildren: config.tiers[tierState.tier].maxActiveChildren,
      })
      if (reservation.reused) {
        throw new RouterError(
          'TEAM_LEDGER_CONFLICT',
          `delegation "${dispatchId}" reuses an existing reservation "${reservation.lease.leaseId}"; refusing to start a duplicate side effect`,
        )
      }
      const provider = ctx.subagents.getProvider(config.delegation.provider)
      if (provider === undefined) {
        await deps.ledger.cancel(reservation.lease.leaseId, 'subagent-provider-missing')
        throw new RouterError('TEAM_CONFIG_INVALID', `subagent provider "${config.delegation.provider}" is not registered`)
      }
      if (!provider.capabilities.agentOptions) {
        await deps.ledger.cancel(reservation.lease.leaseId, 'agent-options-unsupported')
        throw new RouterError('TEAM_CONFIG_INVALID', `subagent provider "${provider.name}" does not accept exact model options`)
      }
      if (!provider.capabilities.agentPreset) {
        await deps.ledger.cancel(reservation.lease.leaseId, 'agent-preset-unsupported')
        throw new RouterError('TEAM_CONFIG_INVALID', `subagent provider "${provider.name}" cannot select the worker preset`)
      }
      if (!provider.capabilities.depthLimit) {
        await deps.ledger.cancel(reservation.lease.leaseId, 'depth-limit-unsupported')
        throw new RouterError('TEAM_CONFIG_INVALID', `subagent provider "${provider.name}" cannot enforce maxDepth`)
      }
      const childName = validateChildName(args.name)
      const childId = SessionId(randomUUID())
      deps.monitor.expectManaged(String(childId), reservation.lease)
      let activationStarted = false
      try {
        exec.signal.throwIfAborted()
        const started = await ctx.subagents.startActivation({
          provider: provider.name,
          label: shortLabel(args.task, args.description),
          ...childName === undefined ? {} : { name: childName },
          prompt: [{ type: 'text', text: args.task }],
          parent: agent,
          childId,
          agentPreset: WORKER_PRESET_ID,
          agentOptions: {
            provider: decision.route.provider,
            model: decision.route.model,
            reasoningEffort: ReasoningEffortId(decision.route.reasoningEffort),
          },
          maxDepth: config.delegation.maxDepth,
          signal: exec.signal,
          delivery: 'parent',
        })
        activationStarted = true
        const admitted = await deps.ledger.admit(reservation.lease.leaseId, {
          activationName: started.name,
          childSessionId: String(started.childId),
        })
        deps.monitor.track(started, admitted)
        void started.result.then(
          () => deps.monitor.settleNow(reservation.lease.leaseId),
          () => deps.monitor.settleNow(reservation.lease.leaseId),
        )
        return {
          kind: 'activation',
          name: started.name,
          dispatchId,
          leaseId: reservation.lease.leaseId,
          role: args.role,
          tier: tierState.tier,
          policyRevision: decision.policyRevision,
          predictedAU: decision.predictedAU,
          route: routeObject(decision.route),
          ...budgetObject(reservation.snapshot) === undefined ? {} : { budget: budgetObject(reservation.snapshot) },
          note: 'Accepted by the native subagent runtime. Final output arrives via the managed completion notice; settled AU appears in the ledger settings page.',
        }
      } catch (error) {
        if (activationStarted) {
          deps.monitor.settleNow(reservation.lease.leaseId)
        } else {
          deps.monitor.forgetManaged(String(childId))
          await deps.ledger.cancel(reservation.lease.leaseId, 'start-activation-failed').catch(() => {})
        }
        if (error instanceof RouterError) throw error
        throw new RouterError(
          'TEAM_CONFIG_INVALID',
          `failed to start delegate: ${error instanceof Error ? error.message : String(error)}`,
          { cause: error },
        )
      }
    },
  })
  definitions.push(delegateTool)

  const agencyTool = defineTool({
    name: 'team_agency',
    description: 'Route and invoke an existing Agency `summon_expert_team` through the official DSH tool pipeline. '
      + 'The wrapper resolves one heterogeneous role route per expert, reserves the batch budget and child slots, '
      + 'adds full `member_models`, then calls the original tool. It cannot run when the original tool is hidden, and it refuses recursion from subagents.',
    parameters: {
      team: { type: 'string', required: true, description: 'Agency team stable id or full name.' },
      task: { type: 'string', required: true, description: 'Complete team brief, including constraints and file paths.' },
      assignments: {
        type: 'array',
        description: 'One heterogeneous role assignment per expert whose route this wrapper should control.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            expert: { type: 'string', required: true, description: 'Agency expert slug or display name.' },
            role: { type: 'string', required: true, enum: [...ROLE_IDS], description: 'Policy role used to choose lane and effort.' },
            risk: { type: 'string', enum: ['normal', 'high', 'critical'], description: 'Risk for review escalation.' },
          },
        },
      },
    },
    output: {
      schema: AGENCY_OUTPUT as any,
      render: (_args, value) => [{ type: 'text', text: String((value as { report?: string }).report ?? '') }],
      presentationMeta: () => ({ kind: 'agency-dispatch' }),
    },
    isConcurrencySafe: () => false,
    async execute(rawArgs, exec) {
      const agent = assertAgent(exec.agent)
      if (agent.session.header.origin === 'subagent' || delegationDepthOf(agent) > 0) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'team_agency is only available to a root Session; experts cannot recursively invoke it')
      }
      const args = rawArgs as {
        team: string
        task: string
        assignments: readonly { expert: string; role: RoleId; risk?: RiskLevel }[]
      }
      if (!Array.isArray(args.assignments) || args.assignments.length === 0) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'assignments must contain at least one expert route')
      }
      const seen = new Set<string>()
      for (const assignment of args.assignments) {
        if (typeof assignment.expert !== 'string' || assignment.expert.trim() === '') {
          throw new RouterError('TEAM_CONFIG_INVALID', 'every Agency assignment needs a non-empty expert slug or name')
        }
        if (seen.has(assignment.expert)) throw new RouterError('TEAM_CONFIG_INVALID', `Agency assignment repeats expert "${assignment.expert}"`)
        seen.add(assignment.expert)
      }
      if (ctx.tools.get('summon_expert_team', agent) === undefined) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'Agency `summon_expert_team` is not visible in this step; load the Agency plugin or keep the tool in the active tool set')
      }
      const config = deps.readConfig()
      const tierState = deps.sessionPolicy.tierFor(agent)
      const maxChildren = config.tiers[tierState.tier].maxActiveChildren
      if (args.assignments.length > maxChildren) {
        throw new RouterError(
          'TEAM_CAPACITY_EXHAUSTED',
          `tier "${tierState.tier}" allows ${String(maxChildren)} active child slots but this Agency batch needs ${String(args.assignments.length)}`,
        )
      }
      const routerConfig = {
        slots: config.slots,
        tiers: config.tiers,
        costModel: config.costModel,
        roleWorkloads: config.roleWorkloads,
      }
      const capabilities = await resolveCapabilities(ctx, routerConfig, exec.signal)
      const parentRoute = await resolveParentRoute(ctx, agent, exec.signal)
      const decisions = []
      for (const assignment of args.assignments) {
        const decision = await resolveLiveDecision({
          ctx,
          config: routerConfig,
          capabilities: capabilities.catalog,
          agent,
          hostPolicyHandle: deps.sessionPolicy.hostPolicyProjection,
          tierId: tierState.tier,
          role: assignment.role,
          risk: assignment.risk,
          policyRevision: deps.policyRevision(),
          signal: exec.signal,
          parentRoute,
        })
        decisions.push({
          expertSlug: assignment.expert,
          route: decision.route,
          predictedAU: decision.predictedAU,
        })
      }
      const agencyArguments = buildAgencyTeamArguments({
        team: args.team,
        task: args.task,
        decisions,
      })
      const predictedAU = decisions.reduce((sum, decision) => sum + decision.predictedAU, 0)
      const rootTaskId = rootSessionIdOf(ctx, agent)
      const dispatchId = `agency-${randomUUID()}`
      const reservation = await deps.ledger.reserve({
        idempotencyKey: `${rootTaskId}\u0000${String(exec.rootCallId)}\u0000${String(exec.callId)}`,
        rootTaskId,
        sessionId: String(agent.session.id),
        dispatchId,
        role: args.assignments[0]?.role ?? 'reviewer',
        tier: tierState.tier,
        policyRevision: deps.policyRevision(),
        costModelVersion: config.costModel.version,
        route: decisions[0]?.route ?? parentRoute,
        predictedAU,
        budgetAU: config.budget.rootBudgetAU,
        maxActiveChildren: maxChildren,
        slotCount: args.assignments.length,
      })
      if (reservation.reused) {
        throw new RouterError('TEAM_LEDGER_CONFLICT', `Agency dispatch "${dispatchId}" reuses an existing reservation`)
      }
      const batchId = `agency-batch-${randomUUID()}`
      deps.monitor.beginBatch({
        batchId,
        leaseId: reservation.lease.leaseId,
        parentSessionId: String(agent.session.id),
        expectedChildren: args.assignments.length,
      })
      try {
        // DSH 0.2.2 exposes `toolSet`; 0.2.3-alpha renamed it to `toolStep`.
        // Forward whichever admission handle this Host provides without
        // compiling against either incompatible property name.
        const execution = exec as unknown as { toolSet?: unknown; toolStep?: unknown }
        const nestedInput: Record<string, unknown> = {
          calls: [{
            type: 'tool-call' as const,
            id: ToolCallId(`agency-call-${randomUUID()}`),
            name: 'summon_expert_team',
            arguments: JSON.stringify(agencyArguments),
          }],
          signal: exec.signal,
          agent,
        }
        if (execution.toolSet !== undefined) nestedInput.toolSet = execution.toolSet
        else if (execution.toolStep !== undefined) nestedInput.toolStep = execution.toolStep
        const nested = await ctx.tools.execute(nestedInput as never)
        const call = nested.results[0]
        if (call === undefined) throw new Error('Agency tool returned no result')
        if (call.result.isError) {
          await deps.monitor.finishBatch(batchId, 'failure')
          throw new RouterError('TEAM_CONFIG_INVALID', `Agency invocation failed: ${call.result.error.message}`)
        }
        await deps.monitor.finishBatch(batchId, 'success')
        const value = call.result.value as { report?: unknown }
        const report = typeof value.report === 'string' ? value.report : JSON.stringify(value)
        return {
          kind: 'agency-dispatch',
          leaseId: reservation.lease.leaseId,
          dispatchId,
          team: args.team,
          report,
          assignments: decisions.map((decision, index) => ({
            expert: decision.expertSlug,
            role: args.assignments[index]?.role ?? 'reviewer',
            route: routeObject(decision.route),
            predictedAU: decision.predictedAU,
          })),
          predictedAU,
          slotCount: args.assignments.length,
          ...budgetObject(reservation.snapshot) === undefined ? {} : { budget: budgetObject(reservation.snapshot) },
          note: 'Invoked through the official tool pipeline. Only supplies assigned member_models; unassigned team members keep Agency defaults.',
        }
      } catch (error) {
        await deps.monitor.finishBatch(batchId, 'failure').catch(() => {})
        if (error instanceof RouterError) throw error
        throw new RouterError(
          'TEAM_CONFIG_INVALID',
          `Agency wrapper failed: ${error instanceof Error ? error.message : String(error)}`,
          { cause: error },
        )
      }
    },
  })
  definitions.push(agencyTool)

  const tierTool = defineTool({
    name: 'team_tier',
    description: 'Switch the current Session between the quality, default and economy heterogeneous tiers. '
      + 'The next delegation reads the new tier; existing children keep their launch snapshot.',
    parameters: {
      tier: {
        type: 'string',
        enum: ['quality', 'default', 'economy'],
        required: true,
        description: 'Tier to apply to this Session.',
      },
    },
    output: {
      schema: TIER_OUTPUT as any,
      render: (_args, value) => [{ type: 'text', text: `tier ${(value as { tier: string }).tier} applied` }],
      presentationMeta: (_args, value) => ({ kind: 'tier-selection', tier: (value as { tier: string }).tier }),
    },
    isConcurrencySafe: () => false,
    async execute(rawArgs, exec) {
      const agent = assertAgent(exec.agent)
      if (agent.session.header.origin === 'subagent') {
        throw new RouterError('TEAM_CONFIG_INVALID', 'team_tier is only available to a root Session')
      }
      const args = rawArgs as { tier: TierId }
      deps.sessionPolicy.setTier(agent, args.tier, 'user')
      const config = deps.readConfig()
      const tier = config.tiers[args.tier]
      const slot = config.slots[tier.rootLane]
      return {
        kind: 'tier-selection',
        tier: args.tier,
        applied: true,
        rootRoute: {
          provider: slot.provider,
          model: slot.model,
          reasoningEffort: tier.rootLane === 'codex' ? tier.codexEffort : tier.flashEffort,
        },
        note: 'Session policy updated. Existing children keep their launch route; the next team_delegate uses the new tier.',
      }
    },
  })
  definitions.push(tierTool)

  const disposers = definitions.map(definition => ctx.tools.register(definition))
  return () => {
    for (const dispose of disposers.reverse()) dispose()
  }
}
