/** Durable per-Session tier and Host-authorized child-route projections. */
import type { Session } from '@deepseek-ai/dsh-session';
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection';
import { z } from 'zod';
import { type TierId } from '../policy.js';
declare module '@deepseek-ai/dsh-session/types' {
    interface SessionEventMap {
        /** Whole-value current-tier record; log-only and never model-visible. */
        'hetero-router/tier-selected': {
            tier: TierId;
            source: 'preset' | 'user' | 'default';
        };
    }
}
export type TierSource = 'preset' | 'user' | 'default';
export interface TierState {
    readonly tier: TierId;
    readonly source: TierSource;
}
/** Current tier, initialized from the Session's creation preset. */
export declare const tierProjectionDefinition: {
    key: "heteroRouterTier";
    stateVersion: 1;
    stateSchema: z.ZodNullable<z.ZodObject<{
        tier: z.ZodEnum<{
            quality: "quality";
            default: "default";
            economy: "economy";
        }>;
        source: z.ZodEnum<{
            default: "default";
            preset: "preset";
            user: "user";
        }>;
    }, z.core.$strict>>;
    init: (header: {
        agentPreset?: string;
    }) => {
        tier: "quality" | "default" | "economy";
        source: "preset";
    } | null;
    apply: (state: TierState | null, event: {
        type: string;
        data?: unknown;
    }) => TierState | null;
};
export declare const hostPolicyProjectionDefinition: {
    key: "subagentModelSelectionPolicy";
    stateVersion: 1;
    stateSchema: z.ZodNullable<z.ZodArray<z.ZodObject<{
        provider: z.ZodString;
        model: z.ZodString;
    }, z.core.$strict>>>;
    init: () => null;
    apply: (state: {
        provider: string;
        model: string;
    }[] | null, event: {
        type: string;
        data?: unknown;
    }) => {
        provider: string;
        model: string;
    }[] | null;
};
export type TierProjectionHandle = ProjectionHandle<TierState | null>;
export type HostPolicyProjectionHandle = ProjectionHandle<{
    provider: string;
    model: string;
}[] | null>;
/** Read the Session tier, falling back to the plugin default. */
export declare function tierOf(handle: TierProjectionHandle, session: Session, fallback: TierId): TierState;
/** Convert the official projection state into the pure policy's shape. */
export declare function hostPolicyOf(handle: HostPolicyProjectionHandle, session: Session): {
    mode: 'allowlist';
    routes: readonly {
        provider: string;
        model: string;
    }[];
} | {
    mode: 'parent-only';
};
//# sourceMappingURL=projections.d.ts.map