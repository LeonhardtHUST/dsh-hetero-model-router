/** Durable per-Session tier and Host-authorized child-route projections. */
import type { Session } from '@deepseek-ai/dsh-session'
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import { z } from 'zod'
import { TIER_IDS, type TierId } from '../policy.js'
import { tierFromPresetId } from '../config.js'

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Whole-value current-tier record; log-only and never model-visible. */
    'hetero-router/tier-selected': {
      tier: TierId
      source: 'preset' | 'user' | 'default'
    }
  }
}

export type TierSource = 'preset' | 'user' | 'default'

export interface TierState {
  readonly tier: TierId
  readonly source: TierSource
}

const tierSchema = z.object({
  tier: z.enum(TIER_IDS),
  source: z.enum(['preset', 'user', 'default']),
}).strict()

/** Current tier, initialized from the Session's creation preset. */
export const tierProjectionDefinition = {
  key: 'heteroRouterTier',
  stateVersion: 1,
  stateSchema: tierSchema.nullable(),
  init: (header: { agentPreset?: string }) => {
    const tier = tierFromPresetId(header.agentPreset)
    return tier === undefined ? null : { tier, source: 'preset' as const }
  },
  apply: (state: TierState | null, event: { type: string; data?: unknown }) => {
    if (event.type === 'hetero-router/tier-selected') {
      const next = tierSchema.parse(event.data)
      if (state !== null && state.tier === next.tier && state.source === next.source) return state
      return next
    }
    if (event.type === 'agent-preset/selected') {
      const presetId = (event.data as { agentPreset?: unknown } | undefined)?.agentPreset
      const tier = typeof presetId === 'string' ? tierFromPresetId(presetId) : undefined
      if (tier === undefined) return state
      if (state !== null && state.tier === tier && state.source === 'preset') return state
      return { tier, source: 'preset' as const }
    }
    return state
  },
} satisfies {
  key: 'heteroRouterTier'
  stateVersion: 1
  stateSchema: z.ZodType<TierState | null>
  init: (header: { agentPreset?: string }) => TierState | null
  apply: (state: TierState | null, event: { type: string; data?: unknown }) => TierState | null
}

/** Exact child provider/model routes authorized by DSH's model-selection policy. */
const allowedRouteSchema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
}).strict()

export const hostPolicyProjectionDefinition = {
  key: 'subagentModelSelectionPolicy',
  stateVersion: 1,
  stateSchema: z.array(allowedRouteSchema).min(1).nullable(),
  init: () => null,
  apply: (state: { provider: string; model: string }[] | null, event: { type: string; data?: unknown }) => {
    if (state !== null || event.type !== 'subagent/model-selection-policy') return state
    const allowedModels = (event.data as { allowedModels?: unknown } | undefined)?.allowedModels
    const parsed = z.array(allowedRouteSchema).min(1).parse(allowedModels)
    return parsed.map(route => ({ ...route }))
  },
} satisfies {
  key: 'subagentModelSelectionPolicy'
  stateVersion: 1
  stateSchema: z.ZodType<{ provider: string; model: string }[] | null>
  init: () => null
  apply: (state: { provider: string; model: string }[] | null, event: { type: string; data?: unknown }) =>
    { provider: string; model: string }[] | null
}

export type TierProjectionHandle = ProjectionHandle<TierState | null>
export type HostPolicyProjectionHandle = ProjectionHandle<{ provider: string; model: string }[] | null>

/** Read the Session tier, falling back to the plugin default. */
export function tierOf(handle: TierProjectionHandle, session: Session, fallback: TierId): TierState {
  return handle.stateOf(session) ?? { tier: fallback, source: 'default' }
}

/** Convert the official projection state into the pure policy's shape. */
export function hostPolicyOf(
  handle: HostPolicyProjectionHandle,
  session: Session,
): { mode: 'allowlist'; routes: readonly { provider: string; model: string }[] } | { mode: 'parent-only' } {
  const routes = handle.stateOf(session)
  return routes === null || routes === undefined
    ? { mode: 'parent-only' }
    : { mode: 'allowlist', routes: routes.map(route => ({ ...route })) }
}
