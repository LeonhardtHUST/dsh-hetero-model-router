import type { Context } from '@deepseek-ai/cordis';
import { Service } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { PluginConfig } from '../config.js';
import { type LaneId, type RoleBinding, type RoleId, type Route, type RiskLevel, type TierId } from '../policy.js';
import type { BudgetLedger, LedgerSnapshot } from '../ledger.js';
import type { SessionPolicyRuntime } from './session-policy.js';
declare module '@deepseek-ai/cordis' {
    interface Context {
        /** Shared heterogeneous route decisions for Team Presets, Agency and other adapters. */
        heteroModelRouter: HeteroModelRouterService;
    }
}
export interface TeamPresetMemberRouteRequest {
    readonly teamId: string;
    readonly memberId?: string;
    readonly memberName?: string;
    readonly role?: RoleId;
    readonly risk?: RiskLevel;
    /** fixed preserves the member's explicit route; inherit uses the parent; policy uses the active tier. */
    readonly binding: RoleBinding['mode'];
    readonly requestedRoute?: Route;
    readonly parentAgent: Agent;
    readonly tierId?: TierId;
    readonly signal?: AbortSignal;
}
export interface TeamPresetMemberRouteDecision {
    readonly kind: 'team-preset-route';
    readonly decisionId: string;
    readonly teamId: string;
    readonly memberId?: string;
    readonly memberName?: string;
    readonly tier: TierId;
    readonly role: RoleId;
    readonly lane: LaneId | null;
    readonly bindingMode: RoleBinding['mode'];
    readonly route: Route;
    readonly predictedAU: number;
    readonly policyRevision: number;
    readonly costModelVersion: string;
    readonly warnings: readonly string[];
    readonly requiresRuntimeRevalidation: true;
}
/** Infer one of the four policy roles from a member's stable id/name. */
export declare function roleForMember(memberId?: string, memberName?: string): RoleId;
/** Stable `ctx.heteroModelRouter` service used by external adapters. */
export declare class HeteroModelRouterService extends Service {
    private readonly deps;
    constructor(ctx: Context, deps: {
        readonly readConfig: () => PluginConfig;
        readonly sessionPolicy: SessionPolicyRuntime;
        readonly ledger: BudgetLedger;
        readonly policyRevision: () => number;
    });
    /**
     * Resolve one Team Presets member route without starting anything.
     * The caller still owns member snapshot persistence, its native lifecycle and
     * its use of `startActivation`; this service only returns a live-preflighted
     * exact route and audit fields.
     */
    resolveTeamPresetMember(request: TeamPresetMemberRouteRequest): Promise<TeamPresetMemberRouteDecision>;
    /** Read the root ledger snapshot for adapter-side diagnostics. */
    ledgerSnapshot(rootTaskId: string): Promise<LedgerSnapshot | undefined>;
}
//# sourceMappingURL=service.d.ts.map