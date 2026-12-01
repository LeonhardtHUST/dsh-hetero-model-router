/** Schemastery form of the plugin's complete editable configuration. */
import type { Volatile } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type BudgetSettings, type DelegationSettings, type PluginConfig } from '../config.js';
import type { CostModel, LaneId, ModelSlot, RoleId, TierId, TierPolicy } from '../policy.js';
/** Loader-facing live Config; each top-level value updates in place. */
export interface Config {
    defaultTier: Volatile<TierId>;
    slots: Volatile<Record<LaneId, ModelSlot>>;
    tiers: Volatile<Record<TierId, TierPolicy>>;
    costModel: Volatile<CostModel>;
    roleWorkloads: Volatile<Record<RoleId, number>>;
    budget: Volatile<BudgetSettings>;
    delegation: Volatile<DelegationSettings>;
}
/** Schema defaults mirror the pure D defaults; the custom settings page edits them. */
export declare const Config: z<Config>;
/** Read all live values into a complete detached snapshot. */
export declare function readPluginConfig(config: Config): PluginConfig;
//# sourceMappingURL=config.d.ts.map