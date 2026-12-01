/**
 * Durable per-root budget reservation and concurrency ledger.
 *
 * Mutation runs through one serialized queue. File persistence uses a
 * write-temp-then-rename replacement; an interrupted write therefore leaves
 * the previous ledger intact. The ledger is intentionally process-local: DSH
 * runs its managed child tree in one Host process, and this layer does not
 * claim cross-process mutual exclusion.
 */
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { RouterError, type Route, type RoleId, type TierId, type UsageMeasurement } from './policy.js'

/** Lifecycle of one admitted delegation reservation. */
export type LeaseStatus =
  | 'starting'
  | 'admitted'
  | 'in_flight'
  | 'settled'
  | 'cancelled_before_dispatch'
  | 'usage_unknown'
  | 'observed'
  | 'observed_settled'
  | 'observed_unknown'

/** Whether a lease was reserved by this plugin or observed from another entry. */
export type LeaseOrigin = 'managed' | 'observed'

/** One measured attempt; repeated attempt ids are ignored for that lease. */
export interface UsageAttemptRecord {
  readonly attemptId: string
  readonly measurement: UsageMeasurement
  readonly recordedAt: number
}

/** One durable reservation/dispatch record. */
export interface LeaseRecord {
  readonly leaseId: string
  readonly idempotencyKey: string
  readonly rootTaskId: string
  readonly sessionId: string
  readonly dispatchId: string
  status: LeaseStatus
  origin: LeaseOrigin
  /** Managed concurrency slots reserved by this lease; observed leases use 1. */
  slotCount: number
  readonly role: RoleId | 'observed'
  readonly tier: TierId | 'observed'
  readonly policyRevision: number
  readonly costModelVersion: string
  route: Route | null
  readonly predictedAU: number
  reservedAU: number
  readonly createdAt: number
  updatedAt: number
  activationName?: string
  childSessionId?: string
  settledAt?: number
  observedAU?: number
  usageCompleteness?: boolean
  unknownComponents?: readonly string[]
  attempts: UsageAttemptRecord[]
}

/** One root task's committed/reserved balances. */
export interface RootLedger {
  readonly rootTaskId: string
  budgetAU: number
  maxActiveChildren: number
  policyRevision: number
  spentAU: number
  unknownAU: number
  reservedAU: number
  /** Actual AU measured from child runs this plugin did not reserve itself. */
  observedSpentAU: number
  /** Observed runs that ended without complete usage accounting. */
  observedUnknownCalls: number
  readonly createdAt: number
  updatedAt: number
  leases: Record<string, LeaseRecord>
}

export interface LedgerState {
  readonly version: 1
  readonly roots: Record<string, RootLedger>
}

export interface LedgerStore {
  load(): Promise<LedgerState>
  save(state: LedgerState): Promise<void>
  /** Optional cross-instance lock covering reload + mutation + save. */
  lock?(): Promise<() => Promise<void>>
}

/** In-memory store for tests and headless embedding. */
export class MemoryLedgerStore implements LedgerStore {
  private state: LedgerState = emptyState()

  async load(): Promise<LedgerState> {
    return structuredClone(this.state)
  }

  async save(state: LedgerState): Promise<void> {
    this.state = structuredClone(state)
  }
}

/** Atomic JSON file store. */
export class FileLedgerStore implements LedgerStore {
  readonly path: string

  constructor(path: string) {
    this.path = path
  }

  async load(): Promise<LedgerState> {
    try {
      const raw = await readFile(this.path, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      return normalizeState(parsed)
    } catch (error) {
      if (isMissingFile(error)) return emptyState()
      throw error
    }
  }

  async lock(): Promise<() => Promise<void>> {
    const lockPath = `${this.path}.lock`
    await mkdir(dirname(lockPath), { recursive: true })
    const deadline = Date.now() + 5_000
    while (true) {
      try {
        const handle = await open(lockPath, 'wx', 0o600)
        await handle.writeFile(`${String(process.pid)}\n`, 'utf8')
        await handle.close()
        return async () => {
          try {
            await unlink(lockPath)
          } catch {
            // A stale-lock sweep or external cleanup already removed it.
          }
        }
      } catch (error) {
        if (typeof error !== 'object' || error === null || !('code' in error) || (error as { code?: unknown }).code !== 'EEXIST') throw error
        try {
          const info = await stat(lockPath)
          if (Date.now() - info.mtimeMs > 30_000) {
            await unlink(lockPath)
            continue
          }
        } catch {
          // The holder released between the open and stat; retry immediately.
        }
        if (Date.now() > deadline) {
          throw new RouterError('TEAM_LEDGER_CONFLICT', `timed out acquiring ledger lock "${lockPath}"`)
        }
        await new Promise(resolve => setTimeout(resolve, 25))
      }
    }
  }

  async save(state: LedgerState): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true })
    const temporary = join(dirname(this.path), `.${randomUUID()}.tmp`)
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    await rename(temporary, this.path)
  }
}

function emptyState(): LedgerState {
  return { version: 1, roots: {} }
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === 'ENOENT'
}

function normalizeState(value: unknown): LedgerState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RouterError('TEAM_LEDGER_CONFLICT', 'ledger document is not an object')
  }
  const record = value as Record<string, unknown>
  if (record.version !== 1 || typeof record.roots !== 'object' || record.roots === null || Array.isArray(record.roots)) {
    throw new RouterError('TEAM_LEDGER_CONFLICT', 'ledger document has an unsupported shape')
  }
  const roots: Record<string, RootLedger> = {}
  for (const [rootId, rawRoot] of Object.entries(record.roots as Record<string, unknown>)) {
    if (typeof rawRoot !== 'object' || rawRoot === null || Array.isArray(rawRoot)) {
      throw new RouterError('TEAM_LEDGER_CONFLICT', `ledger root "${rootId}" is invalid`)
    }
    const root = rawRoot as RootLedger
    if (root.rootTaskId !== rootId || typeof root.leases !== 'object' || root.leases === null || Array.isArray(root.leases)) {
      throw new RouterError('TEAM_LEDGER_CONFLICT', `ledger root "${rootId}" is inconsistent`)
    }
    const copy = structuredClone(root) as RootLedger & Record<string, unknown>
    copy.spentAU ??= 0
    copy.unknownAU ??= 0
    copy.reservedAU ??= 0
    copy.observedSpentAU ??= 0
    copy.observedUnknownCalls ??= 0
    for (const lease of Object.values(copy.leases) as LeaseRecord[]) {
      lease.origin ??= 'managed'
      lease.slotCount ??= 1
      lease.route ??= null
    }
    roots[rootId] = copy
  }
  return { version: 1, roots }
}

export interface ReserveLeaseInput {
  readonly idempotencyKey: string
  readonly rootTaskId: string
  readonly sessionId: string
  readonly dispatchId: string
  readonly role: RoleId
  readonly tier: TierId
  readonly policyRevision: number
  readonly costModelVersion: string
  readonly route: Route
  readonly predictedAU: number
  readonly budgetAU: number
  readonly maxActiveChildren: number
  /** Number of managed child slots this lease occupies; defaults to 1. */
  readonly slotCount?: number
  readonly now?: number
}

export interface StartObservedInput {
  readonly rootTaskId: string
  readonly sessionId: string
  readonly childSessionId: string
  readonly budgetAU: number
  readonly maxActiveChildren: number
  readonly policyRevision: number
  readonly costModelVersion: string
  readonly now?: number
}

export interface ReserveLeaseResult {
  readonly lease: LeaseRecord
  readonly reused: boolean
  readonly snapshot: LedgerSnapshot
}

export interface LedgerSnapshot {
  readonly rootTaskId: string
  readonly budgetAU: number
  readonly spentAU: number
  readonly unknownAU: number
  readonly reservedAU: number
  readonly observedSpentAU: number
  readonly observedUnknownCalls: number
  readonly committedAU: number
  readonly remainingAU: number
  readonly maxActiveChildren: number
  readonly activeChildren: number
  readonly activeObservedChildren: number
  readonly policyRevision: number
  readonly leases: readonly LeaseRecord[]
}

const ACTIVE_STATUSES: ReadonlySet<LeaseStatus> = new Set(['starting', 'admitted', 'in_flight'])
const ACTIVE_OBSERVED_STATUSES: ReadonlySet<LeaseStatus> = new Set(['observed'])
const TERMINAL_STATUSES: ReadonlySet<LeaseStatus> = new Set([
  'settled',
  'cancelled_before_dispatch',
  'usage_unknown',
  'observed_settled',
  'observed_unknown',
])

function roundAU(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

function cloneLease(lease: LeaseRecord): LeaseRecord {
  return structuredClone(lease)
}

/** One root-level budget and capacity arbiter. */
export class BudgetLedger {
  private state: LedgerState = emptyState()
  private ready: Promise<void>
  private tail: Promise<void> = Promise.resolve()

  constructor(
    private readonly store: LedgerStore,
    private readonly clock: () => number = Date.now,
  ) {
    this.ready = this.load()
  }

  /** Wait for the persisted state to load. */
  async whenReady(): Promise<void> {
    await this.ready
  }

  private async load(): Promise<void> {
    this.state = await this.store.load()
  }

  private runExclusive<T>(operation: () => Promise<T> | T): Promise<T> {
    const run = this.tail.then(async () => {
      await this.ready
      const release = this.store.lock === undefined ? undefined : await this.store.lock()
      try {
        if (this.store.lock !== undefined) this.state = await this.store.load()
        return await operation()
      } finally {
        await release?.()
      }
    })
    this.tail = run.then(() => {}, () => {})
    return run
  }

  private root(rootTaskId: string): RootLedger | undefined {
    return this.state.roots[rootTaskId]
  }

  private ensureRoot(rootTaskId: string, budgetAU: number, maxActiveChildren: number, policyRevision: number, now: number): RootLedger {
    let root = this.root(rootTaskId)
    if (root === undefined) {
      root = {
        rootTaskId,
        budgetAU,
        maxActiveChildren,
        policyRevision,
        spentAU: 0,
        unknownAU: 0,
        reservedAU: 0,
        observedSpentAU: 0,
        observedUnknownCalls: 0,
        createdAt: now,
        updatedAt: now,
        leases: {},
      }
      this.state.roots[rootTaskId] = root
      return root
    }
    root.budgetAU = budgetAU
    root.maxActiveChildren = maxActiveChildren
    root.policyRevision = policyRevision
    root.updatedAt = now
    return root
  }

  private activeChildren(root: RootLedger): number {
    return Object.values(root.leases)
      .filter(lease => lease.origin === 'managed' && ACTIVE_STATUSES.has(lease.status))
      .reduce((sum, lease) => sum + lease.slotCount, 0)
  }

  private activeObservedChildren(root: RootLedger): number {
    return Object.values(root.leases)
      .filter(lease => lease.origin === 'observed' && ACTIVE_OBSERVED_STATUSES.has(lease.status))
      .length
  }

  private observedKnownAU(root: RootLedger): number {
    return Object.values(root.leases)
      .filter(lease => lease.origin === 'observed')
      .flatMap(lease => lease.attempts)
      .reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0)
  }

  private committed(root: RootLedger): number {
    return root.spentAU + this.observedKnownAU(root) + root.unknownAU + root.reservedAU
  }

  private snapshotOf(root: RootLedger): LedgerSnapshot {
    return {
      rootTaskId: root.rootTaskId,
      budgetAU: root.budgetAU,
      spentAU: roundAU(root.spentAU),
      unknownAU: roundAU(root.unknownAU),
      reservedAU: roundAU(root.reservedAU),
      observedSpentAU: roundAU(this.observedKnownAU(root)),
      observedUnknownCalls: root.observedUnknownCalls,
      committedAU: roundAU(this.committed(root)),
      remainingAU: roundAU(root.budgetAU - this.committed(root)),
      maxActiveChildren: root.maxActiveChildren,
      activeChildren: this.activeChildren(root),
      activeObservedChildren: this.activeObservedChildren(root),
      policyRevision: root.policyRevision,
      leases: Object.values(root.leases).map(cloneLease),
    }
  }

  /** Reserve capacity and budget atomically, reusing an idempotent prior call. */
  reserve(input: ReserveLeaseInput): Promise<ReserveLeaseResult> {
    return this.runExclusive(async () => {
      if (input.idempotencyKey.trim().length === 0) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'idempotencyKey must be non-empty')
      }
      if (!Number.isFinite(input.predictedAU) || input.predictedAU < 0) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'predictedAU must be finite and non-negative')
      }
      const slotCount = input.slotCount ?? 1
      if (!Number.isSafeInteger(slotCount) || slotCount < 1) {
        throw new RouterError('TEAM_CONFIG_INVALID', 'slotCount must be a positive safe integer')
      }
      for (const root of Object.values(this.state.roots)) {
        const existing = Object.values(root.leases).find(lease => lease.idempotencyKey === input.idempotencyKey)
        if (existing !== undefined) {
          return { lease: cloneLease(existing), reused: true, snapshot: this.snapshotOf(root) }
        }
      }
      const now = input.now ?? this.clock()
      const root = this.ensureRoot(
        input.rootTaskId,
        input.budgetAU,
        input.maxActiveChildren,
        input.policyRevision,
        now,
      )
      if (this.activeChildren(root) + slotCount > root.maxActiveChildren) {
        throw new RouterError(
          'TEAM_CAPACITY_EXHAUSTED',
          `root "${root.rootTaskId}" already has ${String(this.activeChildren(root))}/${String(root.maxActiveChildren)} active child slots; this delegation needs ${String(slotCount)}`,
        )
      }
      const committed = this.committed(root)
      if (committed + input.predictedAU > root.budgetAU) {
        throw new RouterError(
          'TEAM_BUDGET_EXHAUSTED',
          `root "${root.rootTaskId}" has ${String(roundAU(root.budgetAU - committed))} AU available but the delegation predicts ${String(roundAU(input.predictedAU))} AU`,
        )
      }
      const lease: LeaseRecord = {
        leaseId: `lease-${randomUUID()}`,
        idempotencyKey: input.idempotencyKey,
        rootTaskId: input.rootTaskId,
        sessionId: input.sessionId,
        dispatchId: input.dispatchId,
        status: 'starting',
        origin: 'managed',
        slotCount,
        role: input.role,
        tier: input.tier,
        policyRevision: input.policyRevision,
        costModelVersion: input.costModelVersion,
        route: structuredClone(input.route),
        predictedAU: input.predictedAU,
        reservedAU: input.predictedAU,
        createdAt: now,
        updatedAt: now,
        attempts: [],
      }
      root.leases[lease.leaseId] = lease
      root.reservedAU = roundAU(root.reservedAU + lease.reservedAU)
      root.updatedAt = now
      await this.store.save(this.state)
      return { lease: cloneLease(lease), reused: false, snapshot: this.snapshotOf(root) }
    })
  }

  /**
   * Create an accounting-only record for a child started outside this plugin's
   * managed tools. It reserves no AU and no concurrency slot because that
   * entry already dispatched; it exists so real usage is still attributed to
   * the root task and visible as observed coverage.
   */
  startObserved(input: StartObservedInput): Promise<{ lease: LeaseRecord; reused: boolean }> {
    return this.runExclusive(async () => {
      const idempotencyKey = `observed:${input.childSessionId}`
      for (const root of Object.values(this.state.roots)) {
        const existing = Object.values(root.leases).find(lease => lease.idempotencyKey === idempotencyKey)
        if (existing !== undefined) return { lease: cloneLease(existing), reused: true }
      }
      const now = input.now ?? this.clock()
      const root = this.ensureRoot(
        input.rootTaskId,
        input.budgetAU,
        input.maxActiveChildren,
        input.policyRevision,
        now,
      )
      const lease: LeaseRecord = {
        leaseId: `observe-${randomUUID()}`,
        idempotencyKey,
        rootTaskId: input.rootTaskId,
        sessionId: input.sessionId,
        dispatchId: `observed:${input.childSessionId}`,
        status: 'observed',
        origin: 'observed',
        slotCount: 1,
        role: 'observed',
        tier: 'observed',
        policyRevision: input.policyRevision,
        costModelVersion: input.costModelVersion,
        route: null,
        predictedAU: 0,
        reservedAU: 0,
        createdAt: now,
        updatedAt: now,
        childSessionId: input.childSessionId,
        attempts: [],
      }
      root.leases[lease.leaseId] = lease
      root.updatedAt = now
      await this.store.save(this.state)
      return { lease: cloneLease(lease), reused: false }
    })
  }

  /** Attach the first exact route observed for an accounting-only child. */
  setObservedRoute(leaseId: string, route: Route, now = this.clock()): Promise<LeaseRecord> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (lease.origin !== 'observed' || lease.route !== null) return cloneLease(lease)
      lease.route = structuredClone(route)
      lease.updatedAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return cloneLease(lease)
    })
  }

  /** Finalize an observed run without pretending it had a budget reservation. */
  endObserved(leaseId: string, now = this.clock()): Promise<{ lease: LeaseRecord; snapshot: LedgerSnapshot }> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (lease.origin !== 'observed' || lease.status !== 'observed') {
        return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) }
      }
      const knownAU = roundAU(lease.attempts.reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0))
      const complete = lease.attempts.length > 0 && lease.attempts.every(attempt => attempt.measurement.completeness)
      const unknownComponents = [...new Set(lease.attempts.flatMap(attempt => attempt.measurement.unknownComponents))]
      root.observedSpentAU = roundAU(root.observedSpentAU + knownAU)
      lease.observedAU = roundAU(knownAU)
      lease.usageCompleteness = complete
      lease.unknownComponents = complete ? [] : unknownComponents.length === 0 ? ['usage'] : unknownComponents
      if (complete) {
        lease.status = 'observed_settled'
      } else {
        lease.status = 'observed_unknown'
        root.observedUnknownCalls += 1
      }
      lease.settledAt = now
      lease.updatedAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) }
    })
  }

  private findLease(leaseId: string): { root: RootLedger; lease: LeaseRecord } {
    for (const root of Object.values(this.state.roots)) {
      const lease = root.leases[leaseId]
      if (lease !== undefined) return { root, lease }
    }
    throw new RouterError('TEAM_LEDGER_CONFLICT', `unknown ledger lease "${leaseId}"`)
  }

  /** Bind a successfully started activation to its reservation. */
  admit(leaseId: string, binding: { activationName?: string; childSessionId?: string; now?: number }): Promise<LeaseRecord> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (TERMINAL_STATUSES.has(lease.status)) {
        throw new RouterError('TEAM_LEDGER_CONFLICT', `lease "${leaseId}" is already ${lease.status}`)
      }
      const now = binding.now ?? this.clock()
      if (lease.status === 'starting') lease.status = 'admitted'
      if (binding.activationName !== undefined) lease.activationName = binding.activationName
      if (binding.childSessionId !== undefined) lease.childSessionId = binding.childSessionId
      lease.updatedAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return cloneLease(lease)
    })
  }

  /** Record one attempt's usage; identical attempt ids are idempotent. */
  recordUsage(leaseId: string, attemptId: string, measurement: UsageMeasurement, now = this.clock()): Promise<LeaseRecord> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (TERMINAL_STATUSES.has(lease.status)) return cloneLease(lease)
      if (lease.attempts.some(attempt => attempt.attemptId === attemptId)) return cloneLease(lease)
      lease.attempts.push({ attemptId, measurement: structuredClone(measurement), recordedAt: now })
      if (lease.status === 'admitted') lease.status = 'in_flight'
      lease.updatedAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return cloneLease(lease)
    })
  }

  /** Settle a lease from every recorded attempt. Missing usage stays unknown. */
  settle(leaseId: string, now = this.clock()): Promise<{ lease: LeaseRecord; snapshot: LedgerSnapshot }> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (lease.origin === 'observed') {
        throw new RouterError('TEAM_LEDGER_CONFLICT', `lease "${leaseId}" is an observed run; use endObserved()`)
      }
      if (TERMINAL_STATUSES.has(lease.status)) {
        return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) }
      }
      const knownAU = lease.attempts.reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0)
      const complete = lease.attempts.length > 0 && lease.attempts.every(attempt => attempt.measurement.completeness)
      const unknownComponents = [...new Set(lease.attempts.flatMap(attempt => attempt.measurement.unknownComponents))]
      root.reservedAU = roundAU(root.reservedAU - lease.reservedAU)
      lease.reservedAU = 0
      if (lease.attempts.length === 0) {
        lease.status = 'usage_unknown'
        root.unknownAU = roundAU(root.unknownAU + lease.predictedAU)
        lease.unknownComponents = ['usage']
      } else if (complete) {
        lease.status = 'settled'
        lease.observedAU = roundAU(knownAU)
        root.spentAU = roundAU(root.spentAU + knownAU)
        lease.usageCompleteness = true
        lease.unknownComponents = []
      } else {
        lease.status = 'usage_unknown'
        lease.observedAU = roundAU(knownAU)
        lease.usageCompleteness = false
        lease.unknownComponents = unknownComponents
        const unknownReservation = Math.max(0, lease.predictedAU - knownAU)
        root.spentAU = roundAU(root.spentAU + knownAU)
        root.unknownAU = roundAU(root.unknownAU + unknownReservation)
      }
      lease.settledAt = now
      lease.updatedAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) }
    })
  }

  /** Release only a reservation that never reached the subagent runtime. */
  cancel(leaseId: string, reason: string, now = this.clock()): Promise<LeaseRecord> {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId)
      if (TERMINAL_STATUSES.has(lease.status)) return cloneLease(lease)
      if (lease.status !== 'starting') {
        throw new RouterError('TEAM_LEDGER_CONFLICT', `cannot cancel lease "${leaseId}" after dispatch (${lease.status})`)
      }
      root.reservedAU = roundAU(root.reservedAU - lease.reservedAU)
      lease.reservedAU = 0
      lease.status = 'cancelled_before_dispatch'
      lease.unknownComponents = [reason]
      lease.updatedAt = now
      lease.settledAt = now
      root.updatedAt = now
      await this.store.save(this.state)
      return cloneLease(lease)
    })
  }

  /**
   * Convert leases orphaned by a Host restart to conservative unknown usage.
   * Concurrency slots are released because no live child can survive this
   * process; the full reservation remains committed against the budget.
   */
  recoverOrphans(now = this.clock()): Promise<{ recovered: number }> {
    return this.runExclusive(async () => {
      let recovered = 0
      for (const root of Object.values(this.state.roots)) {
        for (const lease of Object.values(root.leases)) {
          if (lease.origin === 'observed' && ACTIVE_OBSERVED_STATUSES.has(lease.status)) {
            lease.status = 'observed_unknown'
            lease.usageCompleteness = false
            lease.unknownComponents = ['host-restart']
            lease.settledAt = now
            lease.updatedAt = now
            root.observedUnknownCalls += 1
            root.updatedAt = now
            recovered += 1
            continue
          }
          if (!ACTIVE_STATUSES.has(lease.status)) continue
          root.reservedAU = roundAU(root.reservedAU - lease.reservedAU)
          root.unknownAU = roundAU(root.unknownAU + lease.reservedAU)
          lease.reservedAU = 0
          lease.status = 'usage_unknown'
          lease.usageCompleteness = false
          lease.unknownComponents = ['host-restart']
          lease.settledAt = now
          lease.updatedAt = now
          root.updatedAt = now
          recovered += 1
        }
      }
      if (recovered > 0) await this.store.save(this.state)
      return { recovered }
    })
  }

  /** Read one root snapshot; unknown roots are created only by reserve(). */
  snapshot(rootTaskId: string): Promise<LedgerSnapshot | undefined> {
    return this.runExclusive(() => {
      const root = this.root(rootTaskId)
      return root === undefined ? undefined : this.snapshotOf(root)
    })
  }

  /** List every known root without exposing mutable state. */
  snapshots(): Promise<readonly LedgerSnapshot[]> {
    return this.runExclusive(() => Object.values(this.state.roots).map(root => this.snapshotOf(root)))
  }
}

/** Construct the default ledger path under a DSH home. */
export function ledgerPath(dshHome: string): string {
  return join(dshHome, 'dsh-hetero-model-router', 'ledger.json')
}
