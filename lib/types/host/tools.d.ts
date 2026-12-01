/** Model-facing tools: team_routes, team_delegate and the auxiliary team_tier. */
import type { Context } from '@deepseek-ai/cordis';
import type { BudgetLedger } from '../ledger.js';
import { type PluginConfig } from '../config.js';
import type { DispatchMonitor } from './dispatch.js';
import type { SessionPolicyRuntime } from './session-policy.js';
export interface RouterToolDeps {
    readonly ctx: Context;
    readonly ledger: BudgetLedger;
    readonly monitor: DispatchMonitor;
    readonly sessionPolicy: SessionPolicyRuntime;
    readonly readConfig: () => PluginConfig;
    readonly policyRevision: () => number;
}
/** Register the router tools on the owning host context. */
export declare function registerRouterTools(deps: RouterToolDeps): Promise<() => void>;
//# sourceMappingURL=tools.d.ts.map