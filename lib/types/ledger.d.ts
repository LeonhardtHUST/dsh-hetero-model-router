import { type Route, type RoleId, type TierId, type UsageMeasurement } from './policy.js';
/** Lifecycle of one admitted delegation reservation. */
export type LeaseStatus = 'starting' | 'admitted' | 'in_flight' | 'settled' | 'cancelled_before_dispatch' | 'usage_unknown' | 'observed' | 'observed_settled' | 'observed_unknown';
/** Whether a lease was reserved by this plugin or observed from another entry. */
export type LeaseOrigin = 'managed' | 'observed';
/** One measured attempt; repeated attempt ids are ignored for that lease. */
export interface UsageAttemptRecord {
    readonly attemptId: string;
    readonly measurement: UsageMeasurement;
    readonly recordedAt: number;
}
/** One durable reservation/dispatch record. */
export interface LeaseRecord {
    readonly leaseId: string;
    readonly idempotencyKey: string;
    readonly rootTaskId: string;
    readonly sessionId: string;
    readonly dispatchId: string;
    status: LeaseStatus;
    origin: LeaseOrigin;
    /** Managed concurrency slots reserved by this lease; observed leases use 1. */
    slotCount: number;
    readonly role: RoleId | 'observed';
    readonly tier: TierId | 'observed';
    readonly policyRevision: number;
    readonly costModelVersion: string;
    route: Route | null;
    readonly predictedAU: number;
    reservedAU: number;
    readonly createdAt: number;
    updatedAt: number;
    activationName?: string;
    childSessionId?: string;
    settledAt?: number;
    observedAU?: number;
    usageCompleteness?: boolean;
    unknownComponents?: readonly string[];
    attempts: UsageAttemptRecord[];
}
/** One root task's committed/reserved balances. */
export interface RootLedger {
    readonly rootTaskId: string;
    budgetAU: number;
    maxActiveChildren: number;
    policyRevision: number;
    spentAU: number;
    unknownAU: number;
    reservedAU: number;
    /** Actual AU measured from child runs this plugin did not reserve itself. */
    observedSpentAU: number;
    /** Observed runs that ended without complete usage accounting. */
    observedUnknownCalls: number;
    readonly createdAt: number;
    updatedAt: number;
    leases: Record<string, LeaseRecord>;
}
export interface LedgerState {
    readonly version: 1;
    readonly roots: Record<string, RootLedger>;
}
export interface LedgerStore {
    load(): Promise<LedgerState>;
    save(state: LedgerState): Promise<void>;
    /** Optional cross-instance lock covering reload + mutation + save. */
    lock?(): Promise<() => Promise<void>>;
}
/** In-memory store for tests and headless embedding. */
export declare class MemoryLedgerStore implements LedgerStore {
    private state;
    load(): Promise<LedgerState>;
    save(state: LedgerState): Promise<void>;
}
/** Atomic JSON file store. */
export declare class FileLedgerStore implements LedgerStore {
    readonly path: string;
    constructor(path: string);
    load(): Promise<LedgerState>;
    lock(): Promise<() => Promise<void>>;
    save(state: LedgerState): Promise<void>;
}
export interface ReserveLeaseInput {
    readonly idempotencyKey: string;
    readonly rootTaskId: string;
    readonly sessionId: string;
    readonly dispatchId: string;
    readonly role: RoleId;
    readonly tier: TierId;
    readonly policyRevision: number;
    readonly costModelVersion: string;
    readonly route: Route;
    readonly predictedAU: number;
    readonly budgetAU: number;
    readonly maxActiveChildren: number;
    /** Number of managed child slots this lease occupies; defaults to 1. */
    readonly slotCount?: number;
    readonly now?: number;
}
export interface StartObservedInput {
    readonly rootTaskId: string;
    readonly sessionId: string;
    readonly childSessionId: string;
    readonly budgetAU: number;
    readonly maxActiveChildren: number;
    readonly policyRevision: number;
    readonly costModelVersion: string;
    readonly now?: number;
}
export interface ReserveLeaseResult {
    readonly lease: LeaseRecord;
    readonly reused: boolean;
    readonly snapshot: LedgerSnapshot;
}
export interface LedgerSnapshot {
    readonly rootTaskId: string;
    readonly budgetAU: number;
    readonly spentAU: number;
    readonly unknownAU: number;
    readonly reservedAU: number;
    readonly observedSpentAU: number;
    readonly observedUnknownCalls: number;
    readonly committedAU: number;
    readonly remainingAU: number;
    readonly maxActiveChildren: number;
    readonly activeChildren: number;
    readonly activeObservedChildren: number;
    readonly policyRevision: number;
    readonly leases: readonly LeaseRecord[];
}
/** One root-level budget and capacity arbiter. */
export declare class BudgetLedger {
    private readonly store;
    private readonly clock;
    private state;
    private ready;
    private tail;
    constructor(store: LedgerStore, clock?: () => number);
    /** Wait for the persisted state to load. */
    whenReady(): Promise<void>;
    private load;
    private runExclusive;
    private root;
    private ensureRoot;
    private activeChildren;
    private activeObservedChildren;
    private observedKnownAU;
    private committed;
    private snapshotOf;
    /** Reserve capacity and budget atomically, reusing an idempotent prior call. */
    reserve(input: ReserveLeaseInput): Promise<ReserveLeaseResult>;
    /**
     * Create an accounting-only record for a child started outside this plugin's
     * managed tools. It reserves no AU and no concurrency slot because that
     * entry already dispatched; it exists so real usage is still attributed to
     * the root task and visible as observed coverage.
     */
    startObserved(input: StartObservedInput): Promise<{
        lease: LeaseRecord;
        reused: boolean;
    }>;
    /** Attach the first exact route observed for an accounting-only child. */
    setObservedRoute(leaseId: string, route: Route, now?: number): Promise<LeaseRecord>;
    /** Finalize an observed run without pretending it had a budget reservation. */
    endObserved(leaseId: string, now?: number): Promise<{
        lease: LeaseRecord;
        snapshot: LedgerSnapshot;
    }>;
    private findLease;
    /** Bind a successfully started activation to its reservation. */
    admit(leaseId: string, binding: {
        activationName?: string;
        childSessionId?: string;
        now?: number;
    }): Promise<LeaseRecord>;
    /** Record one attempt's usage; identical attempt ids are idempotent. */
    recordUsage(leaseId: string, attemptId: string, measurement: UsageMeasurement, now?: number): Promise<LeaseRecord>;
    /** Settle a lease from every recorded attempt. Missing usage stays unknown. */
    settle(leaseId: string, now?: number): Promise<{
        lease: LeaseRecord;
        snapshot: LedgerSnapshot;
    }>;
    /** Release only a reservation that never reached the subagent runtime. */
    cancel(leaseId: string, reason: string, now?: number): Promise<LeaseRecord>;
    /**
     * Convert leases orphaned by a Host restart to conservative unknown usage.
     * Concurrency slots are released because no live child can survive this
     * process; the full reservation remains committed against the budget.
     */
    recoverOrphans(now?: number): Promise<{
        recovered: number;
    }>;
    /** Read one root snapshot; unknown roots are created only by reserve(). */
    snapshot(rootTaskId: string): Promise<LedgerSnapshot | undefined>;
    /** List every known root without exposing mutable state. */
    snapshots(): Promise<readonly LedgerSnapshot[]>;
}
/** Construct the default ledger path under a DSH home. */
export declare function ledgerPath(dshHome: string): string;
//# sourceMappingURL=ledger.d.ts.map