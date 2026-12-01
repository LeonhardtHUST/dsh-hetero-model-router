/** Editable plugin configuration and safe fallback resolution. */
import {
  DEFAULT_ROUTER_CONFIG,
  TIER_IDS,
  type CostModel,
  type LaneId,
  type ModelSlot,
  type RoleId,
  type RouterConfig,
  type TierId,
  type TierPolicy,
} from './policy.js'

export interface BudgetSettings {
  /** Maximum planned/observed AU for one root task. */
  rootBudgetAU: number
  /** Convert in-flight leases from a previous Host process to unknown usage. */
  recoverOrphansOnStart: boolean
}

export interface DelegationSettings {
  /** Registered subagent backend used for managed child runs. */
  provider: string
  /** Maximum delegation depth; the default forbids grandchildren. */
  maxDepth: number
  /** Register the three lead presets and the worker preset. */
  registerPresets: boolean
}

export interface PluginConfig {
  defaultTier: TierId
  slots: Record<LaneId, ModelSlot>
  tiers: Record<TierId, TierPolicy>
  costModel: CostModel
  roleWorkloads: Record<RoleId, number>
  budget: BudgetSettings
  delegation: DelegationSettings
}

export const DEFAULT_PLUGIN_CONFIG: PluginConfig = {
  defaultTier: 'default',
  slots: structuredClone(DEFAULT_ROUTER_CONFIG.slots),
  tiers: structuredClone(DEFAULT_ROUTER_CONFIG.tiers),
  costModel: structuredClone(DEFAULT_ROUTER_CONFIG.costModel),
  roleWorkloads: structuredClone(DEFAULT_ROUTER_CONFIG.roleWorkloads),
  budget: {
    rootBudgetAU: 5000,
    recoverOrphansOnStart: true,
  },
  delegation: {
    provider: 'spawn',
    maxDepth: 1,
    registerPresets: true,
  },
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function mergePlain<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return (override === undefined ? structuredClone(base) : structuredClone(override)) as T
  }
  const result: Record<string, unknown> = structuredClone(base)
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue
    result[key] = key in result ? mergePlain(result[key], value) : structuredClone(value)
  }
  return result as T
}

/** Merge partial composition/user values over complete D defaults. */
export function mergePluginConfig(input: unknown): PluginConfig {
  const merged = mergePlain(DEFAULT_PLUGIN_CONFIG, input)
  if (!TIER_IDS.includes(merged.defaultTier)) merged.defaultTier = 'default'
  if (!Number.isFinite(merged.budget.rootBudgetAU) || merged.budget.rootBudgetAU <= 0) {
    merged.budget.rootBudgetAU = DEFAULT_PLUGIN_CONFIG.budget.rootBudgetAU
  }
  if (!Number.isSafeInteger(merged.delegation.maxDepth) || merged.delegation.maxDepth < 0) {
    merged.delegation.maxDepth = DEFAULT_PLUGIN_CONFIG.delegation.maxDepth
  }
  if (typeof merged.delegation.provider !== 'string' || merged.delegation.provider.trim() === '') {
    merged.delegation.provider = DEFAULT_PLUGIN_CONFIG.delegation.provider
  }
  return merged
}

/** Project the editable form onto the pure router's input snapshot. */
export function routerConfigFrom(config: PluginConfig): RouterConfig {
  return {
    slots: structuredClone(config.slots),
    tiers: structuredClone(config.tiers),
    costModel: structuredClone(config.costModel),
    roleWorkloads: structuredClone(config.roleWorkloads),
  }
}

/** Tier already encoded by one of this plugin's preset ids. */
export function tierFromPresetId(presetId: string | null | undefined): TierId | undefined {
  if (presetId === 'hetero-quality' || presetId === 'hetero-default' || presetId === 'hetero-economy') {
    return presetId.slice('hetero-'.length) as TierId
  }
  return undefined
}

/** Preset id for one tier. */
export function presetIdForTier(tier: TierId): string {
  return `hetero-${tier}`
}
