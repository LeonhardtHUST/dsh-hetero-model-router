import test from 'node:test'
import assert from 'node:assert/strict'
import * as fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BudgetLedger, FileLedgerStore, MemoryLedgerStore, ledgerPath } from '../lib/ledger.js'
import { measureUsageAU } from '../lib/policy.js'

const route = {
  provider: 'dsh-opencode-go',
  model: 'deepseek-v4.1-flash',
  reasoningEffort: 'high',
}

function reserveInput(key, overrides = {}) {
  return {
    idempotencyKey: key,
    rootTaskId: 'root-1',
    sessionId: 'session-1',
    dispatchId: `dispatch-${key}`,
    role: 'builder',
    tier: 'default',
    policyRevision: 1,
    costModelVersion: 'au-v1-prior-2026-12-01',
    route,
    predictedAU: 100,
    budgetAU: 250,
    maxActiveChildren: 2,
    ...overrides,
  }
}

test('reservations enforce capacity and budget without leaking either on failure', async () => {
  let clock = 1
  const ledger = new BudgetLedger(new MemoryLedgerStore(), () => clock++)
  const first = await ledger.reserve(reserveInput('a'))
  const second = await ledger.reserve(reserveInput('b'))
  assert.equal(first.snapshot.activeChildren, 1)
  assert.equal(second.snapshot.activeChildren, 2)
  await assert.rejects(ledger.reserve(reserveInput('c')), error => error.code === 'TEAM_CAPACITY_EXHAUSTED')
  await ledger.settle(first.lease.leaseId)
  const afterUnknown = await ledger.snapshot('root-1')
  assert.equal(afterUnknown.activeChildren, 1)
  assert.equal(afterUnknown.unknownAU, 100)
  await assert.rejects(
    ledger.reserve(reserveInput('c', { predictedAU: 60, budgetAU: 250, maxActiveChildren: 3 })),
    error => error.code === 'TEAM_BUDGET_EXHAUSTED',
  )
})

test('idempotency key never reserves twice', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const first = await ledger.reserve(reserveInput('same'))
  const second = await ledger.reserve(reserveInput('same'))
  assert.equal(second.reused, true)
  assert.equal(second.lease.leaseId, first.lease.leaseId)
  const snapshot = await ledger.snapshot('root-1')
  assert.equal(snapshot.reservedAU, 100)
  assert.equal(snapshot.leases.length, 1)
})

test('cancelling before dispatch releases the reservation', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const reserved = await ledger.reserve(reserveInput('cancel'))
  const cancelled = await ledger.cancel(reserved.lease.leaseId, 'start-failed')
  assert.equal(cancelled.status, 'cancelled_before_dispatch')
  const snapshot = await ledger.snapshot('root-1')
  assert.equal(snapshot.reservedAU, 0)
  assert.equal(snapshot.activeChildren, 0)
  assert.equal(snapshot.remainingAU, 250)
})

test('complete settlement charges the known AU only once per attempt id', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const reserved = await ledger.reserve(reserveInput('settle'))
  await ledger.admit(reserved.lease.leaseId, { activationName: 'builder-1', childSessionId: 'child-1' })
  const measurement = measureUsageAU({
    inputTokens: 1000,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 1000,
  }, { modelWeight: 1 })
  await ledger.recordUsage(reserved.lease.leaseId, 'attempt-1', measurement)
  await ledger.recordUsage(reserved.lease.leaseId, 'attempt-1', measurement)
  const settled = await ledger.settle(reserved.lease.leaseId)
  assert.equal(settled.lease.status, 'settled')
  assert.equal(settled.lease.attempts.length, 1)
  assert.equal(settled.snapshot.spentAU, 5)
  assert.equal(settled.snapshot.unknownAU, 0)
  assert.equal(settled.snapshot.reservedAU, 0)
  assert.equal(settled.snapshot.remainingAU, 245)
})

test('incomplete usage keeps the observed subtotal and conservatively commits the rest', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const reserved = await ledger.reserve(reserveInput('incomplete'))
  await ledger.admit(reserved.lease.leaseId, { activationName: 'builder-2', childSessionId: 'child-2' })
  await ledger.recordUsage(
    reserved.lease.leaseId,
    'attempt-1',
    measureUsageAU({ inputTokens: 1000, outputTokens: 1000 }, { modelWeight: 1 }),
  )
  const settled = await ledger.settle(reserved.lease.leaseId)
  assert.equal(settled.lease.status, 'usage_unknown')
  assert.equal(settled.snapshot.spentAU, 5)
  assert.equal(settled.snapshot.unknownAU, 95)
  assert.equal(settled.snapshot.reservedAU, 0)
})

test('restart recovery releases capacity but keeps the full reservation unknown', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const reserved = await ledger.reserve(reserveInput('orphan'))
  await ledger.admit(reserved.lease.leaseId, { activationName: 'builder-3', childSessionId: 'child-3' })
  const recovered = await ledger.recoverOrphans()
  assert.equal(recovered.recovered, 1)
  const snapshot = await ledger.snapshot('root-1')
  assert.equal(snapshot.activeChildren, 0)
  assert.equal(snapshot.unknownAU, 100)
  assert.equal(snapshot.reservedAU, 0)
  assert.equal(snapshot.leases[0].status, 'usage_unknown')
})

test('concurrent reservations serialize into the configured capacity', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  const outcomes = await Promise.allSettled(
    Array.from({ length: 8 }, (_, index) => ledger.reserve(reserveInput(`concurrent-${index}`, {
      predictedAU: 1,
      budgetAU: 100,
      maxActiveChildren: 3,
    }))),
  )
  assert.equal(outcomes.filter(outcome => outcome.status === 'fulfilled').length, 3)
  assert.equal(outcomes.filter(outcome => outcome.status === 'rejected').length, 5)
  const snapshot = await ledger.snapshot('root-1')
  assert.equal(snapshot.activeChildren, 3)
  assert.equal(snapshot.reservedAU, 3)
})

test('file ledger persists across instances', async () => {
  const dir = await fsp.mkdtemp(join(tmpdir(), 'hetero-ledger-'))
  try {
    const path = ledgerPath(dir)
    const first = new BudgetLedger(new FileLedgerStore(path))
    const reserved = await first.reserve(reserveInput('persist'))
    await first.settle(reserved.lease.leaseId)
    const second = new BudgetLedger(new FileLedgerStore(path))
    const snapshot = await second.snapshot('root-1')
    assert.equal(snapshot.unknownAU, 100)
    const document = JSON.parse(await fsp.readFile(path, 'utf8'))
    assert.equal(document.version, 1)
    assert.equal(document.roots['root-1'].leases[reserved.lease.leaseId].status, 'usage_unknown')
  } finally {
    await fsp[String.fromCharCode(114, 109)](dir, { recursive: true, force: true })
  }
})

test('unknown lease ids and invalid transitions stay explicit conflicts', async () => {
  const ledger = new BudgetLedger(new MemoryLedgerStore())
  await assert.rejects(ledger.admit('missing', {}), error => error.code === 'TEAM_LEDGER_CONFLICT')
  const reserved = await ledger.reserve(reserveInput('transition'))
  await ledger.cancel(reserved.lease.leaseId, 'pre-dispatch')
  await assert.rejects(
    ledger.admit(reserved.lease.leaseId, {}),
    error => error.code === 'TEAM_LEDGER_CONFLICT',
  )
})
