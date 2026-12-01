/** Map native child sessions to ledger leases and measure their real token usage. */
import type { Context } from '@deepseek-ai/cordis'
import type { SubagentActivation, SubagentRunEndInfo } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-subagent'
import { measureUsageAU, type Route, type UsageSnapshot } from '../policy.js'
import type { BudgetLedger, LeaseRecord } from '../ledger.js'
import type { PluginConfig } from '../config.js'
import { laneOf } from './router.js'

interface TrackedDispatch {
  readonly leaseId: string
  readonly childSessionId: string
  readonly route: Route
}

/** Observe child session events and settle the matching dispatch exactly once. */
export class DispatchMonitor {
  private readonly tracked = new Map<string, TrackedDispatch>()
  private readonly disposeSession: () => void
  private readonly disposeSubagent: () => void

  constructor(
    private readonly ctx: Context,
    private readonly ledger: BudgetLedger,
    private readonly readConfig: () => PluginConfig,
  ) {
    this.disposeSession = ctx.on('session/event', (session, event) => {
      if (event.type !== 'assistant/message') return
      const tracked = this.tracked.get(String(session.id))
      if (tracked === undefined || event.data.usage === undefined) return
      const config = this.readConfig()
      const lane = laneOf({
        slots: config.slots,
        tiers: config.tiers,
        costModel: config.costModel,
        roleWorkloads: config.roleWorkloads,
      }, tracked.route)
      const measurement = measureUsageAU(event.data.usage as UsageSnapshot, {
        modelWeight: lane === null ? 1 : config.costModel.modelWeights[lane],
        modelLane: lane,
        costModelVersion: config.costModel.version,
        tokenWeights: config.costModel.tokenWeights,
      })
      void this.ledger.recordUsage(
        tracked.leaseId,
        `assistant:${String(event.seq)}`,
        measurement,
      ).catch((error: unknown) => {
        this.ctx.logger.warn('hetero-model-router: usage record failed: %s', error instanceof Error ? error.message : String(error))
      })
    })
    this.disposeSubagent = ctx.on('subagent/end', (info: SubagentRunEndInfo) => {
      const tracked = this.tracked.get(String(info.id))
      if (tracked === undefined) return
      this.tracked.delete(String(info.id))
      void this.ledger.settle(tracked.leaseId).catch((error: unknown) => {
        this.ctx.logger.warn('hetero-model-router: ledger settlement failed: %s', error instanceof Error ? error.message : String(error))
      })
    })
  }

  /** Bind one started child to its lease before any child event can be missed. */
  track(activation: SubagentActivation, lease: LeaseRecord): void {
    this.tracked.set(String(activation.childId), {
      leaseId: lease.leaseId,
      childSessionId: String(activation.childId),
      route: { ...lease.route },
    })
  }

  /** Settle a failed child that never reached the run catalog. */
  settleNow(leaseId: string): void {
    void this.ledger.settle(leaseId).catch((error: unknown) => {
      this.ctx.logger.warn('hetero-model-router: ledger settlement failed: %s', error instanceof Error ? error.message : String(error))
    })
  }

  dispose(): void {
    this.disposeSession()
    this.disposeSubagent()
    this.tracked.clear()
  }
}
