import type { Context } from '@deepseek-ai/cordis';
import { Config } from './config.js';
/** Cordis plugin name; keep the row id and settings namespace in sync. */
export declare const name = "hetero-model-router";
export declare const SETTINGS_NAMESPACE = "hetero-model-router";
/** Services that must be present before this plugin can mount. */
export declare const inject: string[];
/** Mount the router host service, presets and model-facing tools. */
export declare function apply(ctx: Context, config: Config): Promise<void>;
export { Config };
//# sourceMappingURL=index.d.ts.map