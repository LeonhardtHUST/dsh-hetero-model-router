/**
 * Pure heterogeneous routing policy and AU accounting.
 *
 * This module deliberately has no DeepSeek Harness runtime imports. It accepts
 * detached snapshots and returns decisions; all permission, capability and
 * persistence claims remain host-side concerns.
 *
 * Fact/design status:
 * - F: DSH exposes exact provider/model routes and per-model reasoning efforts.
 * - D: tiers, role bindings, soft workload shares and AU coefficients here are
 *   project design assumptions until calibrated with real usage.
 */
export declare const TIER_IDS: readonly ["quality", "default", "economy"];
export type TierId = (typeof TIER_IDS)[number];
export declare const ROLE_IDS: readonly ["scout", "builder", "architect", "reviewer"];
export type RoleId = (typeof ROLE_IDS)[number];
export declare const LANE_IDS: readonly ["codex", "flash"];
export type LaneId = (typeof LANE_IDS)[number];
export declare const RISK_LEVELS: readonly ["normal", "high", "critical"];
export type RiskLevel = (typeof RISK_LEVELS)[number];
export declare const COST_MODEL_VERSION = "au-v1-prior-2026-12-01";
export declare const PLANNING_WORKLOAD = 100;
/** One exact provider/model/reasoning-effort route. */
export interface Route {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort: string;
}
/** One logical lane binding. User-visible aliases are separate from exact ids. */
export interface ModelSlot {
    readonly lane: LaneId;
    readonly provider: string;
    readonly model: string;
    readonly alias: string;
    readonly efforts: readonly string[];
    readonly defaultEffort: string;
    readonly resolutionStatus: 'resolved' | 'unresolved' | 'missing';
}
/** A role's routing source. */
export type RoleBinding = {
    readonly mode: 'policy';
    readonly lane: LaneId;
    readonly effort?: string;
} | {
    readonly mode: 'fixed';
    readonly route: Route;
} | {
    readonly mode: 'inherit';
};
/** Escalate a role when the caller marks the task risky. */
export interface EscalationRule {
    readonly role: RoleId;
    readonly minRisk: Exclude<RiskLevel, 'normal'>;
    readonly lane: LaneId;
    readonly effort: string;
    readonly reason: string;
}
/** One collaboration tier. Shares are soft workload targets, never quotas. */
export interface TierPolicy {
    readonly id: TierId;
    readonly name: string;
    readonly rootLane: LaneId;
    readonly codexShare: number;
    readonly codexEffort: string;
    readonly flashEffort: string;
    readonly maxActiveChildren: number;
    readonly roles: Readonly<Record<RoleId, RoleBinding>>;
    readonly escalations: readonly EscalationRule[];
}
/** AU coefficient snapshot for one frozen cost-model version. */
export interface CostModel {
    readonly version: string;
    readonly modelWeights: Readonly<Record<LaneId, number>>;
    readonly effortWeights: Readonly<Record<LaneId, Readonly<Record<string, number>>>>;
    readonly tokenWeights: {
        readonly inputTokens: number;
        readonly cacheReadTokens: number;
        readonly cacheWriteTokens: number;
        readonly outputTokens: number;
    };
}
/** Complete editable router input used by pure decisions. */
export interface RouterConfig {
    readonly slots: Readonly<Record<LaneId, ModelSlot>>;
    readonly tiers: Readonly<Record<TierId, TierPolicy>>;
    readonly costModel: CostModel;
    readonly roleWorkloads: Readonly<Record<RoleId, number>>;
}
/** Capability snapshot, normally resolved from the live LLM catalog. */
export interface ModelCapability {
    readonly available: boolean;
    readonly efforts: readonly string[];
    readonly inputModalities?: readonly string[];
    readonly contextWindow?: number;
}
export type CapabilityCatalog = Readonly<Record<string, Readonly<Record<string, ModelCapability>>>>;
/** Exact provider/model pair allowed by the Host model-selection policy. */
export interface AllowedRoute {
    readonly provider: string;
    readonly model: string;
}
/** Host-derived authorization snapshot for explicit child model selection. */
export type HostRoutePolicy = {
    readonly mode: 'allowlist';
    readonly routes: readonly AllowedRoute[];
} | {
    readonly mode: 'parent-only';
};
export type RouterErrorCode = 'TEAM_CONFIG_INVALID' | 'TEAM_ROLE_UNKNOWN' | 'TEAM_MODEL_UNRESOLVED' | 'TEAM_EFFORT_REQUIRED' | 'TEAM_EFFORT_UNSUPPORTED' | 'TEAM_HOST_ROUTE_DENIED' | 'TEAM_PARENT_ROUTE_REQUIRED' | 'TEAM_BUDGET_EXHAUSTED' | 'TEAM_CAPACITY_EXHAUSTED' | 'TEAM_LEDGER_CONFLICT';
/** Stable diagnostic carrying a project-owned code. */
export declare class RouterError extends Error {
    readonly code: RouterErrorCode;
    constructor(code: RouterErrorCode, message: string, options?: ErrorOptions);
}
/** Normalize an exact provider/model pair for equality checks. */
export declare function routeKey(route: Pick<Route, 'provider' | 'model'>): string;
/** Deep-copy a route so callers cannot mutate policy state through a result. */
export declare function cloneRoute(route: Route): Route;
/** Detached lane lookup by exact route. */
export declare function laneForRoute(config: RouterConfig, route: Pick<Route, 'provider' | 'model'>): LaneId | undefined;
/** Effort supported by a capability snapshot, if capabilities are known. */
export declare function supportsEffort(capability: ModelCapability | undefined, effort: string): boolean;
/** Validate the complete editable policy before it can steer a call. */
export declare function validateRouterConfig(config: RouterConfig): void;
/** Planned AU for one complete tier under the frozen reference workload. */
export declare function planningAUForTier(tier: TierPolicy, costModel: CostModel, baselineWork?: number): number;
export interface TierEstimateReport {
    readonly unit: 'AU';
    readonly kind: 'planned';
    readonly status: 'prior-unvalidated';
    readonly costModelVersion: string;
    readonly referenceWorkload: number;
    readonly estimates: Readonly<Record<TierId, number>>;
    readonly monotonic: boolean;
    readonly warnings: readonly string[];
}
/** Compare the three tiers under one shared coefficient snapshot. */
export declare function estimateTiers(config: RouterConfig, baselineWork?: number): TierEstimateReport;
export interface ResolveRouteInput {
    readonly config: RouterConfig;
    readonly tierId: TierId;
    readonly role: RoleId;
    readonly risk?: RiskLevel;
    readonly capabilities: CapabilityCatalog;
    readonly hostPolicy: HostRoutePolicy;
    readonly parentRoute?: Route;
    readonly policyRevision: number;
    readonly decisionId: string;
    readonly baselineWork?: number;
}
/** One auditable preflight route decision. */
export interface RouteDecision {
    readonly kind: 'route-decision';
    readonly decisionId: string;
    readonly tier: TierId;
    readonly role: RoleId;
    readonly risk: RiskLevel;
    readonly lane: LaneId | null;
    readonly bindingMode: RoleBinding['mode'];
    readonly route: Route;
    readonly authority: HostRoutePolicy['mode'];
    readonly policyRevision: number;
    readonly costModelVersion: string;
    readonly baselineWork: number;
    readonly predictedAU: number;
    readonly escalation: {
        readonly reason: string;
    } | null;
    readonly warnings: readonly string[];
    readonly requiresRuntimeRevalidation: true;
}
/** Exact route selected by one role binding before authorization/capability checks. */
export declare function routeForBinding(config: RouterConfig, tier: TierPolicy, binding: RoleBinding, parentRoute?: Route): Route;
/** Resolve and fully validate one exact role route. */
export declare function resolveRoute(input: ResolveRouteInput): RouteDecision;
/** Root model route for one tier. */
export declare function rootRouteForTier(config: RouterConfig, tierId: TierId): Route;
/** One role's route or its per-role preflight diagnostic. */
export interface RouteTableRow {
    readonly role: RoleId;
    readonly lane: LaneId | null;
    readonly bindingMode: RoleBinding['mode'] | null;
    readonly route: Route | null;
    readonly predictedAU: number | null;
    readonly error: {
        readonly code: RouterErrorCode;
        readonly message: string;
    } | null;
}
export interface RouteTable {
    readonly kind: 'route-table';
    readonly tier: TierId;
    readonly tierName: string;
    readonly rootRoute: Route;
    readonly maxActiveChildren: number;
    readonly plan: TierEstimateReport;
    readonly roles: readonly RouteTableRow[];
    readonly warnings: readonly string[];
    readonly requiresRuntimeRevalidation: true;
}
/** Build the read-only route table after applying the same resolution rules. */
export declare function routeTable(input: {
    readonly config: RouterConfig;
    readonly tierId: TierId;
    readonly capabilities: CapabilityCatalog;
    readonly hostPolicy: HostRoutePolicy;
    readonly parentRoute?: Route;
    readonly policyRevision: number;
}): RouteTable;
/** Normalized DeepSeek Harness token usage; input categories are exclusive. */
export interface UsageSnapshot {
    readonly inputTokens?: number;
    readonly outputTokens?: number;
    readonly cacheReadTokens?: number;
    readonly cacheWriteTokens?: number;
    readonly reasoningTokens?: number;
    readonly totalTokens?: number;
}
export interface MeasureUsageOptions {
    readonly modelWeight: number;
    readonly modelLane?: LaneId | null;
    readonly costModelVersion?: string;
    readonly tokenWeights?: CostModel['tokenWeights'];
    readonly inputTokenSemantics?: 'exclusive' | 'inclusive';
    readonly outputIncludesReasoning?: boolean;
}
export interface UsageMeasurement {
    readonly unit: 'AU';
    readonly kind: 'observed-weighted';
    readonly costModelVersion: string;
    readonly coefficientsSnapshot: {
        readonly modelWeight: number;
        readonly modelLane: LaneId | null;
        readonly tokenWeights: CostModel['tokenWeights'];
        readonly inputTokenSemantics: 'exclusive';
        readonly outputIncludesReasoning: true;
    };
    readonly coefficientsAreAssumptions: true;
    readonly knownSubtotal: number;
    readonly completeness: boolean;
    readonly totalAU: number | null;
    readonly unknownComponents: readonly string[];
    readonly knownComponents: Readonly<Record<string, number>>;
    readonly ignoredComponents: readonly string[];
    readonly notes: readonly string[];
}
/** Measure one attempt's normalized usage without double-counting reasoning. */
export declare function measureUsageAU(usage: UsageSnapshot, options: MeasureUsageOptions): UsageMeasurement;
/** Default D coefficients. Every number is editable and prior-unvalidated. */
export declare const DEFAULT_COST_MODEL: CostModel;
/** Default three-tier D policy. Soft shares are workload targets only. */
export declare const DEFAULT_ROUTER_CONFIG: RouterConfig;
/** Agency 1.4.1 model-override bridge input. */
export interface AgencyDecision {
    readonly expertSlug: string;
    readonly route: Route;
}
/** Build real `summon_expert_team` model arguments without invoking the tool. */
export declare function buildAgencyTeamArguments(input: {
    readonly team: string;
    readonly task: string;
    readonly decisions: readonly AgencyDecision[];
}): {
    readonly team: string;
    readonly task: string;
    readonly member_models: readonly {
        readonly expert: string;
        readonly provider: string;
        readonly model: string;
        readonly reasoning_effort: string;
    }[];
};
/** Legacy-compatible estimate helper. */
export declare function estimatePresets(config: RouterConfig): TierEstimateReport;
//# sourceMappingURL=policy.d.ts.map