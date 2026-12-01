/** Map native child sessions to ledger leases and measure their real token usage. */
import type { Context } from '@deepseek-ai/cordis';
import type { SubagentActivation } from '@deepseek-ai/dsh-subagent';
import type { BudgetLedger, LeaseRecord } from '../ledger.js';
import { type PluginConfig } from '../config.js';
interface BatchStart {
    readonly batchId: string;
    readonly leaseId: string;
    readonly parentSessionId: string;
    readonly expectedChildren: number;
}
/** Observe child session events and settle managed, batch and unmanaged runs. */
export declare class DispatchMonitor {
    private readonly ctx;
    private readonly ledger;
    private readonly readConfig;
    private readonly managed;
    private readonly observed;
    private readonly rootObserved;
    private readonly batches;
    private readonly batchByChild;
    private readonly disposeSession;
    private readonly disposeStart;
    private readonly disposeEnd;
    private readonly disposeDisposed;
    constructor(ctx: Context, ledger: BudgetLedger, readConfig: () => PluginConfig);
    private newObservedTrack;
    private measurementFor;
    private handleUsage;
    private handleStart;
    private handleEnd;
    private handleDisposed;
    private settleBatchIfReady;
    /** Register a lease before starting its child, so start events cannot race it. */
    expectManaged(childId: string, lease: LeaseRecord): void;
    /** Drop a pre-registration when startActivation rejected before publication. */
    forgetManaged(childId: string): void;
    /** Bind one started child to its managed lease. */
    track(activation: SubagentActivation, lease: LeaseRecord): void;
    /** Start a fixed-slot batch used by an Agency wrapper around a native tool. */
    beginBatch(input: BatchStart): void;
    /**
     * Stop accepting child starts for a batch. Managed child ends still settle
     * the lease later; a batch that started nothing is cancelled or unknown.
     */
    finishBatch(batchId: string, outcome: 'success' | 'failure'): Promise<void>;
    /** Settle a failed managed child that never reached the run catalog. */
    settleNow(leaseId: string): void;
    dispose(): void;
}
export {};
//# sourceMappingURL=dispatch.d.ts.map