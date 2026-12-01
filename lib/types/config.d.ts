/** Editable plugin configuration and safe fallback resolution. */
import { type CostModel, type LaneId, type ModelSlot, type RoleId, type RouterConfig, type TierId, type TierPolicy } from './policy.js';
export interface BudgetSettings {
    /** Maximum planned/observed AU for one root task. */
    rootBudgetAU: number;
    /** Convert in-flight leases from a previous Host process to unknown usage. */
    recoverOrphansOnStart: boolean;
}
export interface DelegationSettings {
    /** Registered subagent backend used for managed child runs. */
    provider: string;
    /** Maximum delegation depth; the default forbids grandchildren. */
    maxDepth: number;
    /** Register the three lead presets and the worker preset. */
    registerPresets: boolean;
}
export interface PluginConfig {
    defaultTier: TierId;
    slots: Record<LaneId, ModelSlot>;
    tiers: Record<TierId, TierPolicy>;
    costModel: CostModel;
    roleWorkloads: Record<RoleId, number>;
    budget: BudgetSettings;
    delegation: DelegationSettings;
}
export declare const DEFAULT_PLUGIN_CONFIG: PluginConfig;
/** Merge partial composition/user values over complete D defaults. */
export declare function mergePluginConfig(input: unknown): PluginConfig;
/** Project the editable form onto the pure router's input snapshot. */
export declare function routerConfigFrom(config: PluginConfig): RouterConfig;
/** Tier already encoded by one of this plugin's preset ids. */
export declare function tierFromPresetId(presetId: string | null | undefined): TierId | undefined;
/** Preset id for one tier. */
export declare function presetIdForTier(tier: TierId): string;
//# sourceMappingURL=config.d.ts.map