/** Schemastery form of the plugin's complete editable configuration. */
import type { Volatile } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  DEFAULT_PLUGIN_CONFIG,
  mergePluginConfig,
  type BudgetSettings,
  type DelegationSettings,
  type PluginConfig,
} from '../config.js'
import type { CostModel, LaneId, ModelSlot, RoleId, TierId, TierPolicy } from '../policy.js'

/** Loader-facing live Config; each top-level value updates in place. */
export interface Config {
  defaultTier: Volatile<TierId>
  slots: Volatile<Record<LaneId, ModelSlot>>
  tiers: Volatile<Record<TierId, TierPolicy>>
  costModel: Volatile<CostModel>
  roleWorkloads: Volatile<Record<RoleId, number>>
  budget: Volatile<BudgetSettings>
  delegation: Volatile<DelegationSettings>
}

const tierIdSchema = z.union([
  z.const('quality' as const),
  z.const('default' as const),
  z.const('economy' as const),
]) as z<TierId>

/** Schema defaults mirror the pure D defaults; the custom settings page edits them. */
export const Config: z<Config> = z.object({
  defaultTier: tierIdSchema.default(DEFAULT_PLUGIN_CONFIG.defaultTier).volatile(),
  slots: z.any().default(DEFAULT_PLUGIN_CONFIG.slots).volatile(),
  tiers: z.any().default(DEFAULT_PLUGIN_CONFIG.tiers).volatile(),
  costModel: z.any().default(DEFAULT_PLUGIN_CONFIG.costModel).volatile(),
  roleWorkloads: z.any().default(DEFAULT_PLUGIN_CONFIG.roleWorkloads).volatile(),
  budget: z.any().default(DEFAULT_PLUGIN_CONFIG.budget).volatile(),
  delegation: z.any().default(DEFAULT_PLUGIN_CONFIG.delegation).volatile(),
}) as z<Config>

/** Read all live values into a complete detached snapshot. */
export function readPluginConfig(config: Config): PluginConfig {
  return mergePluginConfig({
    defaultTier: config.defaultTier.get(),
    slots: config.slots.get(),
    tiers: config.tiers.get(),
    costModel: config.costModel.get(),
    roleWorkloads: config.roleWorkloads.get(),
    budget: config.budget.get(),
    delegation: config.delegation.get(),
  })
}
