/** Root-model defaults and durable per-Session tier selection. */
import type { Context } from '@deepseek-ai/cordis'
import {
  modelSelectionProjectionDefinition,
  type Agent,
  type ModelSelection,
} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import type { PluginConfig } from '../config.js'
import { tierFromPresetId } from '../config.js'
import { rootRouteForTier, RouterError, type TierId } from '../policy.js'
import {
  hostPolicyProjectionDefinition,
  tierOf,
  tierProjectionDefinition,
  type HostPolicyProjectionHandle,
  type TierProjectionHandle,
  type TierState,
} from './projections.js'

export interface SessionPolicyRuntime {
  readonly tierProjection: TierProjectionHandle
  readonly hostPolicyProjection: HostPolicyProjectionHandle
  tierFor(agent: Agent): TierState
  setTier(agent: Agent, tier: TierId, source: 'user' | 'default'): void
}

function isRootAgent(agent: Agent): boolean {
  return agent.session.header.origin !== 'subagent'
}

/** Install handlers that apply root defaults without touching the global profile default. */
export async function installSessionPolicy(
  ctx: Context,
  readConfig: () => PluginConfig,
): Promise<SessionPolicyRuntime> {
  const tierProjection = await ctx.sessionProjections.register(tierProjectionDefinition)
  const hostPolicyProjection = await ctx.sessionProjections.register(hostPolicyProjectionDefinition)
  const modelSelectionProjection = await ctx.sessionProjections.register(modelSelectionProjectionDefinition)
  const applying = new WeakSet<Session>()

  const applyRootDefault = async (agent: Agent): Promise<void> => {
    if (!isRootAgent(agent) || applying.has(agent.session)) return
    applying.add(agent.session)
    try {
      // A resumed or already-used Session keeps its recorded route.
      const modelState = modelSelectionProjection.stateOf(agent.session)
      if (modelState.pending !== null || modelState.lastUsed !== null) return
      const preset = ctx.agentPresets.presetForSession(agent.session) ?? agent.session.header.agentPreset
      const tier = tierFromPresetId(preset)
      if (tier === undefined) return
      const config = readConfig()
      const route = rootRouteForTier({
        slots: config.slots,
        tiers: config.tiers,
        costModel: config.costModel,
        roleWorkloads: config.roleWorkloads,
      }, tier)
      const effective = await ctx.llm.resolveCallConfig({
        provider: route.provider,
        model: route.model,
        reasoningEffort: ReasoningEffortId(route.reasoningEffort),
      })
      if (effective.reasoningEffort === undefined) {
        throw new RouterError('TEAM_EFFORT_REQUIRED', 'root default route did not resolve an explicit reasoning effort')
      }
      // Re-check immediately before the append: user/model/preset selections may settle meanwhile.
      const currentPreset = ctx.agentPresets.presetForSession(agent.session) ?? agent.session.header.agentPreset
      if (tierFromPresetId(currentPreset) !== tier) return
      const currentSelection = modelSelectionProjection.stateOf(agent.session)
      if (currentSelection.pending !== null || currentSelection.lastUsed !== null) return
      const selection: ModelSelection = {
        provider: effective.provider,
        model: effective.model,
        reasoningEffort: ReasoningEffortId(String(effective.reasoningEffort)),
      }
      agent.model.select(selection)
      ctx.logger.info(
        'hetero-model-router: applied root %s/%s/%s for preset %s',
        selection.provider,
        selection.model,
        String(selection.reasoningEffort),
        preset,
      )
    } catch (error) {
      ctx.logger.warn(
        'hetero-model-router: root model default was not applied: %s',
        error instanceof Error ? error.message : String(error),
      )
    } finally {
      applying.delete(agent.session)
    }
  }

  const scheduleRootDefault = (agent: Agent): void => {
    queueMicrotask(() => {
      if (ctx.fiber.uid === null) return
      void applyRootDefault(agent)
    })
  }

  ctx.on('agent/created', ({ agent }) => {
    scheduleRootDefault(agent)
    return undefined
  })
  ctx.on('agent-preset/selected', (sessionId, _preset) => {
    const agent = ctx.agents.get(sessionId)
    if (agent !== undefined) scheduleRootDefault(agent)
  })

  return {
    tierProjection,
    hostPolicyProjection,
    tierFor(agent) {
      return tierOf(tierProjection, agent.session, readConfig().defaultTier)
    },
    setTier(agent, tier, source) {
      const previous = tierProjection.stateOf(agent.session)
      const next: TierState = { tier, source }
      if (previous?.tier === next.tier && previous.source === next.source) return
      agent.session.append('hetero-router/tier-selected', next)
      const modelState = modelSelectionProjection.stateOf(agent.session)
      if (isRootAgent(agent) && modelState.lastUsed === null) {
        const config = readConfig()
        const route = rootRouteForTier({
          slots: config.slots,
          tiers: config.tiers,
          costModel: config.costModel,
          roleWorkloads: config.roleWorkloads,
        }, tier)
        agent.model.select({
          provider: route.provider,
          model: route.model,
          reasoningEffort: ReasoningEffortId(route.reasoningEffort),
        })
      }
    },
  }
}

export type ModelSelectionProjectionHandle = ProjectionHandle<{
  readonly lastUsed: ModelSelection | null
  readonly pending: ModelSelection | null
}>
