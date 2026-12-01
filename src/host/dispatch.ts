/** Map native child sessions to ledger leases and measure their real token usage. */
import type { Context } from '@deepseek-ai/cordis'
import type { SubagentActivation, SubagentRunEndInfo, SubagentRunInfo } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-subagent'
import type { Session } from '@deepseek-ai/dsh-session'
import { SessionId } from '@deepseek-ai/dsh-session'
import { measureUsageAU, type Route, type UsageSnapshot } from '../policy.js'
import type { BudgetLedger, LeaseRecord } from '../ledger.js'
import { tierFromPresetId, type PluginConfig } from '../config.js'
import { laneOf } from './router.js'

interface ManagedTrack {
  readonly leaseId: string
  readonly route: Route | null
}

interface ObservedTrack {
  leaseId: string | null
  ready: Promise<void>
}

interface BatchTrack {
  readonly batchId: string
  readonly leaseId: string
  readonly parentSessionId: string
  readonly expectedChildren: number
  readonly started: Set<string>
  readonly ended: Set<string>
  closed: boolean
  outcome: 'success' | 'failure' | null
  settling: boolean
}

interface BatchStart {
  readonly batchId: string
  readonly leaseId: string
  readonly parentSessionId: string
  readonly expectedChildren: number
}

function routeFromSession(session: Session): Route | null {
  const config = session.requestHeader()?.config
  if (config?.provider === undefined || config.model === undefined) return null
  return {
    provider: config.provider,
    model: config.model,
    reasoningEffort: config.reasoningEffort === undefined ? '' : String(config.reasoningEffort),
  }
}

function rootSessionIdOf(ctx: Context, sessionId: string): string {
  let session = ctx.sessions.get(SessionId(sessionId))
  const seen = new Set<string>()
  while (session !== undefined && session.header.origin === 'subagent' && session.header.parentSession !== undefined) {
    const parentId = String(session.header.parentSession)
    if (seen.has(parentId)) break
    seen.add(parentId)
    const parent = ctx.sessions.get(session.header.parentSession)
    if (parent === undefined) break
    session = parent
  }
  return String(session?.id ?? sessionId)
}

/** Observe child session events and settle managed, batch and unmanaged runs. */
export class DispatchMonitor {
  private readonly managed = new Map<string, ManagedTrack>()
  private readonly observed = new Map<string, ObservedTrack>()
  private readonly rootObserved = new Map<string, ObservedTrack>()
  private readonly batches = new Map<string, BatchTrack>()
  private readonly batchByChild = new Map<string, string>()
  private readonly disposeSession: () => void
  private readonly disposeStart: () => void
  private readonly disposeEnd: () => void
  private readonly disposeDisposed: () => void

  constructor(
    private readonly ctx: Context,
    private readonly ledger: BudgetLedger,
    private readonly readConfig: () => PluginConfig,
  ) {
    this.disposeSession = ctx.on('session/event', (session, event) => {
      if (event.type !== 'assistant/message' || event.data.usage === undefined) return
      void this.handleUsage(session, event.seq, event.data.usage as UsageSnapshot)
    })
    this.disposeStart = ctx.on('subagent/start', (info: SubagentRunInfo) => {
      void this.handleStart(info)
    })
    this.disposeEnd = ctx.on('subagent/end', (info: SubagentRunEndInfo) => {
      void this.handleEnd(info)
    })
    this.disposeDisposed = ctx.on('session/disposed', (session: Session) => {
      void this.handleDisposed(session)
    })
  }

  private newObservedTrack(input: {
    rootTaskId: string
    sessionId: string
    childSessionId: string
  }): ObservedTrack {
    const config = this.readConfig()
    const track: ObservedTrack = { leaseId: null, ready: Promise.resolve() }
    track.ready = this.ledger.startObserved({
      rootTaskId: input.rootTaskId,
      sessionId: input.sessionId,
      childSessionId: input.childSessionId,
      budgetAU: config.budget.rootBudgetAU,
      maxActiveChildren: Math.max(...Object.values(config.tiers).map(tier => tier.maxActiveChildren)),
      policyRevision: 0,
      costModelVersion: config.costModel.version,
    }).then((started) => {
      track.leaseId = started.lease.leaseId
    }, (error: unknown) => {
      this.ctx.logger.warn('hetero-model-router: observed run could not be recorded: %s', error instanceof Error ? error.message : String(error))
    })
    return track
  }

  private measurementFor(route: Route | null, usage: UsageSnapshot) {
    const config = this.readConfig()
    const routerConfig = {
      slots: config.slots,
      tiers: config.tiers,
      costModel: config.costModel,
      roleWorkloads: config.roleWorkloads,
    }
    const lane = route === null ? null : laneOf(routerConfig, route)
    return measureUsageAU(usage, {
      modelWeight: lane === null ? 1 : config.costModel.modelWeights[lane],
      modelLane: lane,
      costModelVersion: config.costModel.version,
      tokenWeights: config.costModel.tokenWeights,
    })
  }

  private async handleUsage(session: Session, sequence: unknown, usage: UsageSnapshot): Promise<void> {
    const childId = String(session.id)
    const managed = this.managed.get(childId)
    let observed = this.observed.get(childId)
    const batchId = this.batchByChild.get(childId)
    if (managed === undefined && observed === undefined && batchId === undefined && session.header.origin !== 'subagent') {
      const preset = this.ctx.agentPresets.presetForSession(session) ?? session.header.agentPreset
      if (tierFromPresetId(preset) !== undefined) {
        observed = this.rootObserved.get(childId)
        if (observed === undefined) {
          observed = this.newObservedTrack({
            rootTaskId: childId,
            sessionId: childId,
            childSessionId: `root:${childId}`,
          })
          this.rootObserved.set(childId, observed)
        }
      }
    }
    if (managed === undefined && observed === undefined && batchId === undefined) return
    if (observed !== undefined) {
      await observed.ready
    }
    const batch = batchId === undefined ? undefined : this.batches.get(batchId)
    const sessionRoute = routeFromSession(session)
    if (observed !== undefined && observed.leaseId !== null && sessionRoute !== null) {
      await this.ledger.setObservedRoute(observed.leaseId, sessionRoute).catch(() => {})
    }
    const route = managed?.route ?? sessionRoute
    const leaseId = managed?.leaseId ?? observed?.leaseId ?? batch?.leaseId
    if (leaseId === undefined || leaseId === null) return
    try {
      await this.ledger.recordUsage(
        leaseId,
        `${childId}:assistant:${String(sequence)}`,
        this.measurementFor(route, usage),
      )
    } catch (error) {
      this.ctx.logger.warn('hetero-model-router: usage record failed: %s', error instanceof Error ? error.message : String(error))
    }
  }

  private async handleStart(info: SubagentRunInfo): Promise<void> {
    const childId = String(info.id)
    if (this.managed.has(childId)) return
    const parentSessionId = String(info.parentSessionId)
    for (const batch of this.batches.values()) {
      if (batch.closed || batch.parentSessionId !== parentSessionId || batch.started.size >= batch.expectedChildren) continue
      batch.started.add(childId)
      this.batchByChild.set(childId, batch.batchId)
      return
    }
    if (this.observed.has(childId)) return
    this.observed.set(childId, this.newObservedTrack({
      rootTaskId: rootSessionIdOf(this.ctx, parentSessionId),
      sessionId: parentSessionId,
      childSessionId: childId,
    }))
  }

  private async handleEnd(info: SubagentRunEndInfo): Promise<void> {
    const childId = String(info.id)
    const managed = this.managed.get(childId)
    if (managed !== undefined) {
      this.managed.delete(childId)
      await this.ledger.settle(managed.leaseId).catch((error: unknown) => {
        this.ctx.logger.warn('hetero-model-router: ledger settlement failed: %s', error instanceof Error ? error.message : String(error))
      })
      return
    }
    const observed = this.observed.get(childId)
    if (observed !== undefined) {
      await observed.ready
      this.observed.delete(childId)
      if (observed.leaseId === null) return
      await this.ledger.endObserved(observed.leaseId).catch((error: unknown) => {
        this.ctx.logger.warn('hetero-model-router: observed settlement failed: %s', error instanceof Error ? error.message : String(error))
      })
      return
    }
    const batchId = this.batchByChild.get(childId)
    if (batchId !== undefined) {
      const batch = this.batches.get(batchId)
      if (batch === undefined) return
      batch.ended.add(childId)
      await this.settleBatchIfReady(batch)
    }
  }

  private async handleDisposed(session: Session): Promise<void> {
    const id = String(session.id)
    const child = this.observed.get(id)
    if (child !== undefined) {
      await child.ready
      this.observed.delete(id)
      if (child.leaseId !== null) {
        await this.ledger.endObserved(child.leaseId).catch((error: unknown) => {
          this.ctx.logger.warn('hetero-model-router: observed session settlement failed: %s', error instanceof Error ? error.message : String(error))
        })
      }
    }
    const root = this.rootObserved.get(id)
    if (root !== undefined) {
      await root.ready
      this.rootObserved.delete(id)
      if (root.leaseId !== null) {
        await this.ledger.endObserved(root.leaseId).catch((error: unknown) => {
          this.ctx.logger.warn('hetero-model-router: root usage settlement failed: %s', error instanceof Error ? error.message : String(error))
        })
      }
    }
  }

  private async settleBatchIfReady(batch: BatchTrack): Promise<void> {
    if (!batch.closed || batch.settling) return
    if (batch.started.size === 0) {
      batch.settling = true
      this.batches.delete(batch.batchId)
      if (batch.outcome === 'failure') {
        await this.ledger.cancel(batch.leaseId, 'agency-not-started').catch(async () => {
          await this.ledger.settle(batch.leaseId).catch(() => {})
        })
      } else {
        await this.ledger.settle(batch.leaseId).catch((error: unknown) => {
          this.ctx.logger.warn('hetero-model-router: agency batch settlement failed: %s', error instanceof Error ? error.message : String(error))
        })
      }
      return
    }
    if (batch.started.size !== batch.ended.size) return
    batch.settling = true
    this.batches.delete(batch.batchId)
    await this.ledger.settle(batch.leaseId).catch((error: unknown) => {
      this.ctx.logger.warn('hetero-model-router: agency batch settlement failed: %s', error instanceof Error ? error.message : String(error))
    })
  }

  /** Register a lease before starting its child, so start events cannot race it. */
  expectManaged(childId: string, lease: LeaseRecord): void {
    this.managed.set(childId, { leaseId: lease.leaseId, route: lease.route === null ? null : { ...lease.route } })
  }

  /** Drop a pre-registration when startActivation rejected before publication. */
  forgetManaged(childId: string): void {
    this.managed.delete(childId)
  }

  /** Bind one started child to its managed lease. */
  track(activation: SubagentActivation, lease: LeaseRecord): void {
    this.managed.set(String(activation.childId), {
      leaseId: lease.leaseId,
      route: lease.route === null ? null : { ...lease.route },
    })
  }

  /** Start a fixed-slot batch used by an Agency wrapper around a native tool. */
  beginBatch(input: BatchStart): void {
    this.batches.set(input.batchId, {
      ...input,
      started: new Set(),
      ended: new Set(),
      closed: false,
      outcome: null,
      settling: false,
    })
  }

  /**
   * Stop accepting child starts for a batch. Managed child ends still settle
   * the lease later; a batch that started nothing is cancelled or unknown.
   */
  finishBatch(batchId: string, outcome: 'success' | 'failure'): Promise<void> {
    const batch = this.batches.get(batchId)
    if (batch === undefined) return Promise.resolve()
    batch.closed = true
    batch.outcome = outcome
    return this.settleBatchIfReady(batch)
  }

  /** Settle a failed managed child that never reached the run catalog. */
  settleNow(leaseId: string): void {
    void this.ledger.settle(leaseId).catch((error: unknown) => {
      this.ctx.logger.warn('hetero-model-router: ledger settlement failed: %s', error instanceof Error ? error.message : String(error))
    })
  }

  dispose(): void {
    this.disposeSession()
    this.disposeStart()
    this.disposeEnd()
    this.disposeDisposed()
    this.managed.clear()
    this.observed.clear()
    this.rootObserved.clear()
    this.batches.clear()
    this.batchByChild.clear()
  }
}
