// src/ledger.ts
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";

// src/policy.ts
var RouterError = class extends Error {
  code;
  constructor(code, message, options) {
    super(message, options);
    this.name = "RouterError";
    this.code = code;
  }
};

// src/ledger.ts
var MemoryLedgerStore = class {
  state = emptyState();
  async load() {
    return structuredClone(this.state);
  }
  async save(state) {
    this.state = structuredClone(state);
  }
};
var FileLedgerStore = class {
  path;
  constructor(path) {
    this.path = path;
  }
  async load() {
    try {
      const raw = await readFile(this.path, "utf8");
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (error) {
      if (isMissingFile(error)) return emptyState();
      throw error;
    }
  }
  async lock() {
    const lockPath = `${this.path}.lock`;
    await mkdir(dirname(lockPath), { recursive: true });
    const deadline = Date.now() + 5e3;
    while (true) {
      try {
        const handle = await open(lockPath, "wx", 384);
        await handle.writeFile(`${String(process.pid)}
`, "utf8");
        await handle.close();
        return async () => {
          try {
            await unlink(lockPath);
          } catch {
          }
        };
      } catch (error) {
        if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "EEXIST") throw error;
        try {
          const info = await stat(lockPath);
          if (Date.now() - info.mtimeMs > 3e4) {
            await unlink(lockPath);
            continue;
          }
        } catch {
        }
        if (Date.now() > deadline) {
          throw new RouterError("TEAM_LEDGER_CONFLICT", `timed out acquiring ledger lock "${lockPath}"`);
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    }
  }
  async save(state) {
    await mkdir(dirname(this.path), { recursive: true });
    const temporary = join(dirname(this.path), `.${randomUUID()}.tmp`);
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}
`, { encoding: "utf8", mode: 384 });
    await rename(temporary, this.path);
  }
};
function emptyState() {
  return { version: 1, roots: {} };
}
function isMissingFile(error) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
function normalizeState(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new RouterError("TEAM_LEDGER_CONFLICT", "ledger document is not an object");
  }
  const record = value;
  if (record.version !== 1 || typeof record.roots !== "object" || record.roots === null || Array.isArray(record.roots)) {
    throw new RouterError("TEAM_LEDGER_CONFLICT", "ledger document has an unsupported shape");
  }
  const roots = {};
  for (const [rootId, rawRoot] of Object.entries(record.roots)) {
    if (typeof rawRoot !== "object" || rawRoot === null || Array.isArray(rawRoot)) {
      throw new RouterError("TEAM_LEDGER_CONFLICT", `ledger root "${rootId}" is invalid`);
    }
    const root = rawRoot;
    if (root.rootTaskId !== rootId || typeof root.leases !== "object" || root.leases === null || Array.isArray(root.leases)) {
      throw new RouterError("TEAM_LEDGER_CONFLICT", `ledger root "${rootId}" is inconsistent`);
    }
    const copy = structuredClone(root);
    copy.spentAU ??= 0;
    copy.unknownAU ??= 0;
    copy.reservedAU ??= 0;
    copy.observedSpentAU ??= 0;
    copy.observedUnknownCalls ??= 0;
    for (const lease of Object.values(copy.leases)) {
      lease.origin ??= "managed";
      lease.slotCount ??= 1;
      lease.route ??= null;
    }
    roots[rootId] = copy;
  }
  return { version: 1, roots };
}
var ACTIVE_STATUSES = /* @__PURE__ */ new Set(["starting", "admitted", "in_flight"]);
var ACTIVE_OBSERVED_STATUSES = /* @__PURE__ */ new Set(["observed"]);
var TERMINAL_STATUSES = /* @__PURE__ */ new Set([
  "settled",
  "cancelled_before_dispatch",
  "usage_unknown",
  "observed_settled",
  "observed_unknown"
]);
function roundAU(value) {
  return Math.round(value * 1e6) / 1e6;
}
function cloneLease(lease) {
  return structuredClone(lease);
}
var BudgetLedger = class {
  constructor(store, clock = Date.now) {
    this.store = store;
    this.clock = clock;
    this.ready = this.load();
  }
  state = emptyState();
  ready;
  tail = Promise.resolve();
  /** Wait for the persisted state to load. */
  async whenReady() {
    await this.ready;
  }
  async load() {
    this.state = await this.store.load();
  }
  runExclusive(operation) {
    const run = this.tail.then(async () => {
      await this.ready;
      const release = this.store.lock === void 0 ? void 0 : await this.store.lock();
      try {
        if (this.store.lock !== void 0) this.state = await this.store.load();
        return await operation();
      } finally {
        await release?.();
      }
    });
    this.tail = run.then(() => {
    }, () => {
    });
    return run;
  }
  root(rootTaskId) {
    return this.state.roots[rootTaskId];
  }
  ensureRoot(rootTaskId, budgetAU, maxActiveChildren, policyRevision, now) {
    let root = this.root(rootTaskId);
    if (root === void 0) {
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
        leases: {}
      };
      this.state.roots[rootTaskId] = root;
      return root;
    }
    root.budgetAU = budgetAU;
    root.maxActiveChildren = maxActiveChildren;
    root.policyRevision = policyRevision;
    root.updatedAt = now;
    return root;
  }
  activeChildren(root) {
    return Object.values(root.leases).filter((lease) => lease.origin === "managed" && ACTIVE_STATUSES.has(lease.status)).reduce((sum, lease) => sum + lease.slotCount, 0);
  }
  activeObservedChildren(root) {
    return Object.values(root.leases).filter((lease) => lease.origin === "observed" && ACTIVE_OBSERVED_STATUSES.has(lease.status)).length;
  }
  observedKnownAU(root) {
    return Object.values(root.leases).filter((lease) => lease.origin === "observed").flatMap((lease) => lease.attempts).reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0);
  }
  committed(root) {
    return root.spentAU + this.observedKnownAU(root) + root.unknownAU + root.reservedAU;
  }
  snapshotOf(root) {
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
      leases: Object.values(root.leases).map(cloneLease)
    };
  }
  /** Reserve capacity and budget atomically, reusing an idempotent prior call. */
  reserve(input) {
    return this.runExclusive(async () => {
      if (input.idempotencyKey.trim().length === 0) {
        throw new RouterError("TEAM_CONFIG_INVALID", "idempotencyKey must be non-empty");
      }
      if (!Number.isFinite(input.predictedAU) || input.predictedAU < 0) {
        throw new RouterError("TEAM_CONFIG_INVALID", "predictedAU must be finite and non-negative");
      }
      const slotCount = input.slotCount ?? 1;
      if (!Number.isSafeInteger(slotCount) || slotCount < 1) {
        throw new RouterError("TEAM_CONFIG_INVALID", "slotCount must be a positive safe integer");
      }
      for (const root2 of Object.values(this.state.roots)) {
        const existing = Object.values(root2.leases).find((lease2) => lease2.idempotencyKey === input.idempotencyKey);
        if (existing !== void 0) {
          return { lease: cloneLease(existing), reused: true, snapshot: this.snapshotOf(root2) };
        }
      }
      const now = input.now ?? this.clock();
      const root = this.ensureRoot(
        input.rootTaskId,
        input.budgetAU,
        input.maxActiveChildren,
        input.policyRevision,
        now
      );
      if (this.activeChildren(root) + slotCount > root.maxActiveChildren) {
        throw new RouterError(
          "TEAM_CAPACITY_EXHAUSTED",
          `root "${root.rootTaskId}" already has ${String(this.activeChildren(root))}/${String(root.maxActiveChildren)} active child slots; this delegation needs ${String(slotCount)}`
        );
      }
      const committed = this.committed(root);
      if (committed + input.predictedAU > root.budgetAU) {
        throw new RouterError(
          "TEAM_BUDGET_EXHAUSTED",
          `root "${root.rootTaskId}" has ${String(roundAU(root.budgetAU - committed))} AU available but the delegation predicts ${String(roundAU(input.predictedAU))} AU`
        );
      }
      const lease = {
        leaseId: `lease-${randomUUID()}`,
        idempotencyKey: input.idempotencyKey,
        rootTaskId: input.rootTaskId,
        sessionId: input.sessionId,
        dispatchId: input.dispatchId,
        status: "starting",
        origin: "managed",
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
        attempts: []
      };
      root.leases[lease.leaseId] = lease;
      root.reservedAU = roundAU(root.reservedAU + lease.reservedAU);
      root.updatedAt = now;
      await this.store.save(this.state);
      return { lease: cloneLease(lease), reused: false, snapshot: this.snapshotOf(root) };
    });
  }
  /**
   * Create an accounting-only record for a child started outside this plugin's
   * managed tools. It reserves no AU and no concurrency slot because that
   * entry already dispatched; it exists so real usage is still attributed to
   * the root task and visible as observed coverage.
   */
  startObserved(input) {
    return this.runExclusive(async () => {
      const idempotencyKey = `observed:${input.childSessionId}`;
      for (const root2 of Object.values(this.state.roots)) {
        const existing = Object.values(root2.leases).find((lease2) => lease2.idempotencyKey === idempotencyKey);
        if (existing !== void 0) return { lease: cloneLease(existing), reused: true };
      }
      const now = input.now ?? this.clock();
      const root = this.ensureRoot(
        input.rootTaskId,
        input.budgetAU,
        input.maxActiveChildren,
        input.policyRevision,
        now
      );
      const lease = {
        leaseId: `observe-${randomUUID()}`,
        idempotencyKey,
        rootTaskId: input.rootTaskId,
        sessionId: input.sessionId,
        dispatchId: `observed:${input.childSessionId}`,
        status: "observed",
        origin: "observed",
        slotCount: 1,
        role: "observed",
        tier: "observed",
        policyRevision: input.policyRevision,
        costModelVersion: input.costModelVersion,
        route: null,
        predictedAU: 0,
        reservedAU: 0,
        createdAt: now,
        updatedAt: now,
        childSessionId: input.childSessionId,
        attempts: []
      };
      root.leases[lease.leaseId] = lease;
      root.updatedAt = now;
      await this.store.save(this.state);
      return { lease: cloneLease(lease), reused: false };
    });
  }
  /** Attach the first exact route observed for an accounting-only child. */
  setObservedRoute(leaseId, route, now = this.clock()) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (lease.origin !== "observed" || lease.route !== null) return cloneLease(lease);
      lease.route = structuredClone(route);
      lease.updatedAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return cloneLease(lease);
    });
  }
  /** Finalize an observed run without pretending it had a budget reservation. */
  endObserved(leaseId, now = this.clock()) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (lease.origin !== "observed" || lease.status !== "observed") {
        return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) };
      }
      const knownAU = roundAU(lease.attempts.reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0));
      const complete = lease.attempts.length > 0 && lease.attempts.every((attempt) => attempt.measurement.completeness);
      const unknownComponents = [...new Set(lease.attempts.flatMap((attempt) => attempt.measurement.unknownComponents))];
      root.observedSpentAU = roundAU(root.observedSpentAU + knownAU);
      lease.observedAU = roundAU(knownAU);
      lease.usageCompleteness = complete;
      lease.unknownComponents = complete ? [] : unknownComponents.length === 0 ? ["usage"] : unknownComponents;
      if (complete) {
        lease.status = "observed_settled";
      } else {
        lease.status = "observed_unknown";
        root.observedUnknownCalls += 1;
      }
      lease.settledAt = now;
      lease.updatedAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) };
    });
  }
  findLease(leaseId) {
    for (const root of Object.values(this.state.roots)) {
      const lease = root.leases[leaseId];
      if (lease !== void 0) return { root, lease };
    }
    throw new RouterError("TEAM_LEDGER_CONFLICT", `unknown ledger lease "${leaseId}"`);
  }
  /** Bind a successfully started activation to its reservation. */
  admit(leaseId, binding) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (TERMINAL_STATUSES.has(lease.status)) {
        throw new RouterError("TEAM_LEDGER_CONFLICT", `lease "${leaseId}" is already ${lease.status}`);
      }
      const now = binding.now ?? this.clock();
      if (lease.status === "starting") lease.status = "admitted";
      if (binding.activationName !== void 0) lease.activationName = binding.activationName;
      if (binding.childSessionId !== void 0) lease.childSessionId = binding.childSessionId;
      lease.updatedAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return cloneLease(lease);
    });
  }
  /** Record one attempt's usage; identical attempt ids are idempotent. */
  recordUsage(leaseId, attemptId, measurement, now = this.clock()) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (TERMINAL_STATUSES.has(lease.status)) return cloneLease(lease);
      if (lease.attempts.some((attempt) => attempt.attemptId === attemptId)) return cloneLease(lease);
      lease.attempts.push({ attemptId, measurement: structuredClone(measurement), recordedAt: now });
      if (lease.status === "admitted") lease.status = "in_flight";
      lease.updatedAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return cloneLease(lease);
    });
  }
  /** Settle a lease from every recorded attempt. Missing usage stays unknown. */
  settle(leaseId, now = this.clock()) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (lease.origin === "observed") {
        throw new RouterError("TEAM_LEDGER_CONFLICT", `lease "${leaseId}" is an observed run; use endObserved()`);
      }
      if (TERMINAL_STATUSES.has(lease.status)) {
        return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) };
      }
      const knownAU = lease.attempts.reduce((sum, attempt) => sum + attempt.measurement.knownSubtotal, 0);
      const complete = lease.attempts.length > 0 && lease.attempts.every((attempt) => attempt.measurement.completeness);
      const unknownComponents = [...new Set(lease.attempts.flatMap((attempt) => attempt.measurement.unknownComponents))];
      root.reservedAU = roundAU(root.reservedAU - lease.reservedAU);
      lease.reservedAU = 0;
      if (lease.attempts.length === 0) {
        lease.status = "usage_unknown";
        root.unknownAU = roundAU(root.unknownAU + lease.predictedAU);
        lease.unknownComponents = ["usage"];
      } else if (complete) {
        lease.status = "settled";
        lease.observedAU = roundAU(knownAU);
        root.spentAU = roundAU(root.spentAU + knownAU);
        lease.usageCompleteness = true;
        lease.unknownComponents = [];
      } else {
        lease.status = "usage_unknown";
        lease.observedAU = roundAU(knownAU);
        lease.usageCompleteness = false;
        lease.unknownComponents = unknownComponents;
        const unknownReservation = Math.max(0, lease.predictedAU - knownAU);
        root.spentAU = roundAU(root.spentAU + knownAU);
        root.unknownAU = roundAU(root.unknownAU + unknownReservation);
      }
      lease.settledAt = now;
      lease.updatedAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return { lease: cloneLease(lease), snapshot: this.snapshotOf(root) };
    });
  }
  /** Release only a reservation that never reached the subagent runtime. */
  cancel(leaseId, reason, now = this.clock()) {
    return this.runExclusive(async () => {
      const { root, lease } = this.findLease(leaseId);
      if (TERMINAL_STATUSES.has(lease.status)) return cloneLease(lease);
      if (lease.status !== "starting") {
        throw new RouterError("TEAM_LEDGER_CONFLICT", `cannot cancel lease "${leaseId}" after dispatch (${lease.status})`);
      }
      root.reservedAU = roundAU(root.reservedAU - lease.reservedAU);
      lease.reservedAU = 0;
      lease.status = "cancelled_before_dispatch";
      lease.unknownComponents = [reason];
      lease.updatedAt = now;
      lease.settledAt = now;
      root.updatedAt = now;
      await this.store.save(this.state);
      return cloneLease(lease);
    });
  }
  /**
   * Convert leases orphaned by a Host restart to conservative unknown usage.
   * Concurrency slots are released because no live child can survive this
   * process; the full reservation remains committed against the budget.
   */
  recoverOrphans(now = this.clock()) {
    return this.runExclusive(async () => {
      let recovered = 0;
      for (const root of Object.values(this.state.roots)) {
        for (const lease of Object.values(root.leases)) {
          if (lease.origin === "observed" && ACTIVE_OBSERVED_STATUSES.has(lease.status)) {
            lease.status = "observed_unknown";
            lease.usageCompleteness = false;
            lease.unknownComponents = ["host-restart"];
            lease.settledAt = now;
            lease.updatedAt = now;
            root.observedUnknownCalls += 1;
            root.updatedAt = now;
            recovered += 1;
            continue;
          }
          if (!ACTIVE_STATUSES.has(lease.status)) continue;
          root.reservedAU = roundAU(root.reservedAU - lease.reservedAU);
          root.unknownAU = roundAU(root.unknownAU + lease.reservedAU);
          lease.reservedAU = 0;
          lease.status = "usage_unknown";
          lease.usageCompleteness = false;
          lease.unknownComponents = ["host-restart"];
          lease.settledAt = now;
          lease.updatedAt = now;
          root.updatedAt = now;
          recovered += 1;
        }
      }
      if (recovered > 0) await this.store.save(this.state);
      return { recovered };
    });
  }
  /** Read one root snapshot; unknown roots are created only by reserve(). */
  snapshot(rootTaskId) {
    return this.runExclusive(() => {
      const root = this.root(rootTaskId);
      return root === void 0 ? void 0 : this.snapshotOf(root);
    });
  }
  /** List every known root without exposing mutable state. */
  snapshots() {
    return this.runExclusive(() => Object.values(this.state.roots).map((root) => this.snapshotOf(root)));
  }
};
function ledgerPath(dshHome) {
  return join(dshHome, "dsh-hetero-model-router", "ledger.json");
}
export {
  BudgetLedger,
  FileLedgerStore,
  MemoryLedgerStore,
  ledgerPath
};
//# sourceMappingURL=ledger.js.map
