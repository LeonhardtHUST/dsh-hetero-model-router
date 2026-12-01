/** Root-model defaults and durable per-Session tier selection. */
import type { Context } from '@deepseek-ai/cordis';
import { type Agent, type ModelSelection } from '@deepseek-ai/dsh-agent';
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection';
import type { PluginConfig } from '../config.js';
import { type TierId } from '../policy.js';
import { type HostPolicyProjectionHandle, type TierProjectionHandle, type TierState } from './projections.js';
export interface SessionPolicyRuntime {
    readonly tierProjection: TierProjectionHandle;
    readonly hostPolicyProjection: HostPolicyProjectionHandle;
    tierFor(agent: Agent): TierState;
    setTier(agent: Agent, tier: TierId, source: 'user' | 'default'): void;
}
/** Install handlers that apply root defaults without touching the global profile default. */
export declare function installSessionPolicy(ctx: Context, readConfig: () => PluginConfig): Promise<SessionPolicyRuntime>;
export type ModelSelectionProjectionHandle = ProjectionHandle<{
    readonly lastUsed: ModelSelection | null;
    readonly pending: ModelSelection | null;
}>;
//# sourceMappingURL=session-policy.d.ts.map