import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_ROUTER_CONFIG,
  RouterError,
  buildAgencyTeamArguments,
  estimateTiers,
  measureUsageAU,
  resolveRoute,
  routeTable,
  rootRouteForTier,
  validateRouterConfig,
} from '../lib/policy.js'

function capabilitiesFor(config = DEFAULT_ROUTER_CONFIG) {
  const capabilities = {}
  for (const slot of Object.values(config.slots)) {
    capabilities[slot.provider] ??= {}
    capabilities[slot.provider][slot.model] = { available: true, efforts: [...slot.efforts], inputModalities: ['text'] }
  }
  for (const tier of Object.values(config.tiers)) {
    for (const binding of Object.values(tier.roles)) {
      if (binding.mode !== 'fixed') continue
      capabilities[binding.route.provider] ??= {}
      capabilities[binding.route.provider][binding.route.model] = {
        available: true,
        efforts: [binding.route.reasoningEffort],
      }
    }
  }
  return capabilities
}

function allAllowed(config = DEFAULT_ROUTER_CONFIG) {
  const routes = []
  for (const slot of Object.values(config.slots)) routes.push({ provider: slot.provider, model: slot.model })
  for (const tier of Object.values(config.tiers)) {
    for (const binding of Object.values(tier.roles)) {
      if (binding.mode === 'fixed') routes.push({ provider: binding.route.provider, model: binding.route.model })
    }
  }
  return [...new Map(routes.map(route => [`${route.provider}/${route.model}`, route])).values()]
}

const parentRoute = {
  provider: 'openai-codex',
  model: 'gpt-6.1-sol',
  reasoningEffort: 'high',
}

test('reference assumptions produce the specified strictly ordered planning AU', () => {
  const report = estimateTiers(DEFAULT_ROUTER_CONFIG)
  assert.equal(report.estimates.quality, 614)
  assert.equal(report.estimates.default, 291.25)
  assert.equal(report.estimates.economy, 136)
  assert.equal(report.monotonic, true)
  assert.equal(report.status, 'prior-unvalidated')
  assert.equal(report.costModelVersion, 'au-v1-prior-2026-12-01')
})

test('changed positive weights expose broken tier ordering without pretending it is measured', () => {
  const config = structuredClone(DEFAULT_ROUTER_CONFIG)
  config.costModel.modelWeights.codex = 0.1
  config.costModel.modelWeights.flash = 10
  const report = estimateTiers(config)
  assert.equal(report.monotonic, false)
  assert.ok(report.warnings.some(warning => warning.includes('ordering')))
})

test('default tier resolves the documented role routes', () => {
  const capabilities = capabilitiesFor()
  const decision = resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'default',
    role: 'builder',
    risk: 'normal',
    capabilities,
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    parentRoute,
    policyRevision: 7,
    decisionId: 'd1',
  })
  assert.deepEqual(decision.route, {
    provider: 'dsh-opencode-go',
    model: 'deepseek-v4.1-flash',
    reasoningEffort: 'high',
  })
  assert.equal(decision.lane, 'flash')
  assert.equal(decision.bindingMode, 'policy')
  assert.equal(decision.authority, 'allowlist')
  assert.equal(decision.requiresRuntimeRevalidation, true)
  assert.ok(decision.predictedAU > 0)
})

test('economy high-risk review explicitly escalates to the Codex lane', () => {
  const decision = resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'economy',
    role: 'reviewer',
    risk: 'high',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    parentRoute,
    policyRevision: 8,
    decisionId: 'd2',
  })
  assert.equal(decision.lane, 'codex')
  assert.deepEqual(decision.route, {
    provider: 'openai-codex',
    model: 'gpt-6.1-sol',
    reasoningEffort: 'medium',
  })
  assert.match(decision.escalation.reason, /High-risk review/)
})

test('parent-only Host policy rejects a different exact route', () => {
  assert.throws(() => resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'default',
    role: 'builder',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'parent-only' },
    parentRoute,
    policyRevision: 1,
    decisionId: 'd3',
  }), error => error instanceof RouterError && error.code === 'TEAM_HOST_ROUTE_DENIED')
})

test('invalid allowlist entry is rejected before dispatch', () => {
  assert.throws(() => resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'default',
    role: 'architect',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'allowlist', routes: [{ provider: 'openai-codex', model: 'not-there' }] },
    parentRoute,
    policyRevision: 1,
    decisionId: 'd4',
  }), error => error instanceof RouterError && error.code === 'TEAM_HOST_ROUTE_DENIED')
})

test('unsupported effort is rejected before any model request', () => {
  assert.throws(() => resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'quality',
    role: 'architect',
    capabilities: {
      ...capabilitiesFor(),
      'openai-codex': {
        'gpt-6.1-sol': { available: true, efforts: ['medium'] },
      },
    },
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    parentRoute,
    policyRevision: 1,
    decisionId: 'd5',
  }), error => error instanceof RouterError && error.code === 'TEAM_EFFORT_UNSUPPORTED')
})

test('missing exact model never silently falls back to another lane', () => {
  const capabilities = capabilitiesFor()
  delete capabilities['dsh-opencode-go']
  assert.throws(() => resolveRoute({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'default',
    role: 'builder',
    capabilities,
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    parentRoute,
    policyRevision: 1,
    decisionId: 'd6',
  }), error => error instanceof RouterError && error.code === 'TEAM_MODEL_UNRESOLVED')
})

test('inherit binding requires an exact parent route', () => {
  const config = structuredClone(DEFAULT_ROUTER_CONFIG)
  config.tiers.default.roles.scout = { mode: 'inherit' }
  assert.throws(() => resolveRoute({
    config,
    tierId: 'default',
    role: 'scout',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    policyRevision: 1,
    decisionId: 'd7',
  }), error => error instanceof RouterError && error.code === 'TEAM_PARENT_ROUTE_REQUIRED')
})

test('fixed binding preserves the exact user route and effort', () => {
  const config = structuredClone(DEFAULT_ROUTER_CONFIG)
  config.tiers.default.roles.builder = {
    mode: 'fixed',
    route: { provider: 'dsh-opencode-go', model: 'deepseek-v4.1-flash', reasoningEffort: 'low' },
  }
  const decision = resolveRoute({
    config,
    tierId: 'default',
    role: 'builder',
    capabilities: capabilitiesFor(config),
    hostPolicy: { mode: 'allowlist', routes: [{ provider: 'dsh-opencode-go', model: 'deepseek-v4.1-flash' }] },
    parentRoute,
    policyRevision: 2,
    decisionId: 'd8',
  })
  assert.equal(decision.bindingMode, 'fixed')
  assert.equal(decision.route.reasoningEffort, 'low')
})

test('root routes follow C/C/F and each tier effort', () => {
  assert.deepEqual(rootRouteForTier(DEFAULT_ROUTER_CONFIG, 'quality'), {
    provider: 'openai-codex', model: 'gpt-6.1-sol', reasoningEffort: 'xhigh',
  })
  assert.deepEqual(rootRouteForTier(DEFAULT_ROUTER_CONFIG, 'default'), {
    provider: 'openai-codex', model: 'gpt-6.1-sol', reasoningEffort: 'high',
  })
  assert.deepEqual(rootRouteForTier(DEFAULT_ROUTER_CONFIG, 'economy'), {
    provider: 'dsh-opencode-go', model: 'deepseek-v4.1-flash', reasoningEffort: 'low',
  })
})

test('route table returns all four roles under one capability snapshot', () => {
  const table = routeTable({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'quality',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'allowlist', routes: allAllowed() },
    parentRoute,
    policyRevision: 3,
  })
  assert.deepEqual(table.roles.map(row => row.role), ['scout', 'builder', 'architect', 'reviewer'])
  assert.equal(table.maxActiveChildren, 4)
  assert.equal(table.plan.monotonic, true)
})

test('measured AU counts reasoning only within output and applies no effort multiplier', () => {
  const measurement = measureUsageAU({
    inputTokens: 1000,
    cacheReadTokens: 1000,
    cacheWriteTokens: 0,
    outputTokens: 1000,
    reasoningTokens: 9999,
  }, {
    modelWeight: 1,
    modelLane: 'flash',
    tokenWeights: DEFAULT_ROUTER_CONFIG.costModel.tokenWeights,
  })
  assert.equal(measurement.completeness, true)
  assert.equal(measurement.totalAU, 5.1)
  assert.deepEqual(measurement.ignoredComponents, ['reasoningTokens', 'reasoningEffort', 'totalTokens'])
})

test('missing usage categories keep the total unknown and report a known subtotal', () => {
  const measurement = measureUsageAU({ inputTokens: 1000, outputTokens: 500 }, { modelWeight: 1 })
  assert.equal(measurement.completeness, false)
  assert.equal(measurement.totalAU, null)
  assert.equal(measurement.knownSubtotal, 3)
  assert.deepEqual(measurement.unknownComponents, ['cacheReadTokens', 'cacheWriteTokens'])
})

test('inclusive cache input is rejected until normalized', () => {
  assert.throws(() => measureUsageAU({ inputTokens: 1000, outputTokens: 1 }, {
    modelWeight: 1,
    inputTokenSemantics: 'inclusive',
  }), error => error instanceof RouterError && error.code === 'TEAM_CONFIG_INVALID')
})

test('Agency bridge emits a full three-field route for every expert', () => {
  const args = buildAgencyTeamArguments({
    team: 'team-1',
    task: 'review this change',
    decisions: [{
      expertSlug: 'security-reviewer',
      route: { provider: 'openai-codex', model: 'gpt-6.1-sol', reasoningEffort: 'xhigh' },
    }],
  })
  assert.deepEqual(args.member_models, [{
    expert: 'security-reviewer',
    provider: 'openai-codex',
    model: 'gpt-6.1-sol',
    reasoning_effort: 'xhigh',
  }])
})

test('duplicate Agency experts are rejected before invocation', () => {
  assert.throws(() => buildAgencyTeamArguments({
    team: 'team-1',
    task: 'task',
    decisions: [
      { expertSlug: 'same', route: { provider: 'p', model: 'm', reasoningEffort: 'high' } },
      { expertSlug: 'same', route: { provider: 'p', model: 'm', reasoningEffort: 'low' } },
    ],
  }), error => error instanceof RouterError && error.code === 'TEAM_CONFIG_INVALID')
})

test('configuration validation rejects impossible concurrency and shares', () => {
  const config = structuredClone(DEFAULT_ROUTER_CONFIG)
  config.tiers.quality.maxActiveChildren = 0
  assert.throws(() => validateRouterConfig(config), error => error instanceof RouterError && error.code === 'TEAM_CONFIG_INVALID')
})


test('route table returns per-role diagnostics instead of failing the whole table', () => {
  const table = routeTable({
    config: DEFAULT_ROUTER_CONFIG,
    tierId: 'quality',
    capabilities: capabilitiesFor(),
    hostPolicy: { mode: 'allowlist', routes: [{ provider: 'dsh-opencode-go', model: 'deepseek-v4.1-flash' }] },
    parentRoute,
    policyRevision: 9,
  })
  const scout = table.roles.find(row => row.role === 'scout')
  const builder = table.roles.find(row => row.role === 'builder')
  assert.equal(scout.error, null)
  assert.equal(scout.route.provider, 'dsh-opencode-go')
  assert.equal(builder.route, null)
  assert.equal(builder.error.code, 'TEAM_HOST_ROUTE_DENIED')
})
