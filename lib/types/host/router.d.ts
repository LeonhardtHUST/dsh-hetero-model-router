import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import { type CapabilityCatalog, type LaneId, type RoleId, type Route, type RouteDecision, type RouteTable, type RouterConfig, type RiskLevel, type TierId } from '../policy.js';
import type { HostPolicyProjectionHandle } from './projections.js';
export interface CapabilityResolution {
    readonly catalog: CapabilityCatalog;
    readonly unresolved: readonly {
        readonly provider: string;
        readonly model: string;
        readonly message: string;
    }[];
}
type CapabilityRoute = {
    readonly provider: string;
    readonly model: string;
};
/** Resolve every configured exact model once, retaining failures as diagnostics. */
export declare function resolveCapabilities(ctx: Context, config: RouterConfig, signal?: AbortSignal, extraRoutes?: readonly CapabilityRoute[]): Promise<CapabilityResolution>;
/** Resolve the parent's exact effective route through the live adapter. */
export declare function resolveParentRoute(ctx: Context, agent: Agent, signal?: AbortSignal): Promise<Route>;
export interface LiveDecisionInput {
    readonly ctx: Context;
    readonly config: RouterConfig;
    readonly capabilities: CapabilityCatalog;
    readonly agent: Agent;
    readonly hostPolicyHandle: HostPolicyProjectionHandle;
    readonly tierId: TierId;
    readonly role: RoleId;
    readonly risk?: RiskLevel;
    readonly policyRevision: number;
    readonly decisionId?: string;
    readonly signal?: AbortSignal;
    readonly parentRoute?: Route;
}
/** Resolve, authorize and live-preflight one route decision. */
export declare function resolveLiveDecision(input: LiveDecisionInput): Promise<RouteDecision>;
/** Build the live read-only route table; one unavailable route is a hard diagnostic. */
export declare function resolveLiveRouteTable(input: {
    readonly ctx: Context;
    readonly config: RouterConfig;
    readonly capabilities: CapabilityCatalog;
    readonly agent: Agent;
    readonly hostPolicyHandle: HostPolicyProjectionHandle;
    readonly tierId: TierId;
    readonly policyRevision: number;
    readonly signal?: AbortSignal;
}): Promise<RouteTable>;
/** Human-readable diagnostic used by tools and settings-facing status. */
export declare function routeErrorEnvelope(error: unknown): {
    code: string;
    message: string;
};
/** Lane of a route for AU weighting. */
export declare function laneOf(config: RouterConfig, route: Pick<Route, 'provider' | 'model'>): LaneId | null;
export {};
//# sourceMappingURL=router.d.ts.map