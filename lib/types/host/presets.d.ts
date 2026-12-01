/** Three lead presets plus one restricted worker preset. */
import type { Context } from '@deepseek-ai/cordis';
import type { TierId } from '../policy.js';
/** The exact three preset ids the settings page and runtime understand. */
export declare const PRESET_IDS: Readonly<Record<TierId, string>>;
export declare const WORKER_PRESET_ID = "hetero-worker";
/** Register the preset roster and return one disposer for every definition. */
export declare function registerHeteroPresets(ctx: Context): Promise<() => Promise<void>>;
//# sourceMappingURL=presets.d.ts.map