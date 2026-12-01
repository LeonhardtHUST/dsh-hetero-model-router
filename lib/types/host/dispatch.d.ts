/** Map native child sessions to ledger leases and measure their real token usage. */
import type { Context } from '@deepseek-ai/cordis';
import type { SubagentActivation } from '@deepseek-ai/dsh-subagent';
import type { BudgetLedger, LeaseRecord } from '../ledger.js';
import type { PluginConfig } from '../config.js';
/** Observe child session events and settle the matching dispatch exactly once. */
export declare class DispatchMonitor {
    private readonly ctx;
    private readonly ledger;
    private readonly readConfig;
    private readonly tracked;
    private readonly disposeSession;
    private readonly disposeSubagent;
    constructor(ctx: Context, ledger: BudgetLedger, readConfig: () => PluginConfig);
    /** Bind one started child to its lease before any child event can be missed. */
    track(activation: SubagentActivation, lease: LeaseRecord): void;
    /** Settle a failed child that never reached the run catalog. */
    settleNow(leaseId: string): void;
    dispose(): void;
}
//# sourceMappingURL=dispatch.d.ts.map