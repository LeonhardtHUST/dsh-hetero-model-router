/** Offline reference logic. No DSH registration, execution, networking, or credentials. */

const LANES = Object.freeze(['codex', 'flash']);
const ORDER = Object.freeze(['quality', 'default', 'economy']);
const ROLES = Object.freeze(['scout', 'builder', 'architect', 'reviewer']);
export const DEFAULT_COST_MODEL_VERSION = 'au-v1-prior-2026-12-01';
const TOKEN_WEIGHTS = Object.freeze({
  inputTokens: 1,
  cacheReadTokens: 0.1,
  cacheWriteTokens: 1,
  outputTokens: 4,
});
const own = (object, key) => object != null && Object.hasOwn(object, key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonEmpty = value => typeof value === 'string' && value.length > 0;
const round = value => Math.round((value + Number.EPSILON) * 1e9) / 1e9;

export class PolicyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PolicyError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new PolicyError(code, message);
}

function positive(value, field) {
  if (!Number.isFinite(value) || value <= 0) fail('INVALID_CONFIG', `${field} must be positive and finite`);
  return value;
}

function costVersion(value) {
  if (!nonEmpty(value)) fail('INVALID_COST_MODEL_VERSION', 'A non-empty costModelVersion is required');
  return value;
}

function routeKey(route, label = 'route') {
  if (!record(route) || !nonEmpty(route.provider) || !nonEmpty(route.model)) {
    fail('INVALID_ROUTE', `${label} requires exact non-empty provider and model strings`);
  }
  // Tuple encoding prevents collisions from separators inside opaque identifiers.
  return JSON.stringify([route.provider, route.model]);
}

function presetFor(config, presetId) {
  if (!ORDER.includes(presetId) || !own(config?.presets, presetId)) {
    fail('UNKNOWN_PRESET', `Unknown preset: ${presetId}`);
  }
  return config.presets[presetId];
}

/** Planning index only: workload × Σ(model share × model weight × effort weight). */
export function estimatePresets(config) {
  const costModelVersion = costVersion(config?.costModelVersion);
  const workload = positive(config?.planning?.referenceWorkload, 'referenceWorkload');
  const estimates = {};
  for (const presetId of ORDER) {
    const preset = presetFor(config, presetId);
    const shares = LANES.map(lane => preset.workloadShares?.[lane]);
    if (shares.some(share => !Number.isFinite(share) || share < 0 || share > 1)
        || Math.abs(shares.reduce((sum, share) => sum + share, 0) - 1) > 1e-9) {
      fail('INVALID_CONFIG', `${presetId} workload shares must be non-negative and sum to 1`);
    }
    estimates[presetId] = round(workload * LANES.reduce((sum, lane) => {
      const effort = preset.reasoningEfforts?.[lane];
      const weight = positive(config.planning.modelWeights?.[lane], `modelWeights.${lane}`);
      const multiplier = positive(config.planning.effortWeights?.[lane]?.[effort], `effortWeights.${lane}.${effort}`);
      return sum + preset.workloadShares[lane] * weight * multiplier;
    }, 0));
  }
  const warnings = [];
  for (let index = 1; index < ORDER.length; index += 1) {
    const higher = ORDER[index - 1], lower = ORDER[index];
    if (!(estimates[higher] > estimates[lower])) {
      warnings.push({
        code: 'ESTIMATE_ORDER_CHANGED',
        message: `Configured assumptions no longer produce ${higher} > ${lower}`,
        higher, lower,
      });
    }
  }
  return {
    assumptions: true,
    unit: 'AU',
    kind: 'planned',
    status: 'prior-unvalidated',
    costModelVersion,
    coefficientsSnapshot: structuredClone({
      modelWeights: config.planning.modelWeights,
      effortWeights: config.planning.effortWeights,
      tokenWeights: { ...TOKEN_WEIGHTS },
      baselineWorkUnit: config.planning.baselineWorkUnit,
      referenceWorkload: workload,
      referenceWorkloadScope: config.planning.referenceWorkloadScope,
      workloadShares: Object.fromEntries(ORDER.map(id => [id, config.presets[id].workloadShares])),
      selectedEfforts: Object.fromEntries(ORDER.map(id => [id, config.presets[id].reasoningEfforts])),
    }),
    referenceWorkload: workload,
    estimates,
    monotonic: warnings.length === 0,
    warnings,
    limitation: 'Actual task cost and subscription quota ordering require measurement.',
  };
}

function assertHostAllows(target, hostSelection, parentRoute) {
  const targetKey = routeKey(target);
  if (hostSelection !== undefined && (!record(hostSelection) || typeof hostSelection.enabled !== 'boolean')) {
    fail('INVALID_MODEL_SELECTION_SETTINGS', 'Host settings require an explicit boolean enabled field');
  }
  if (hostSelection === undefined || hostSelection.enabled === false) {
    if (targetKey !== routeKey(parentRoute, 'parentRoute')) {
      fail('HOST_ROUTE_DENIED', 'Host model selection is absent or disabled; only the exact parent route is permitted');
    }
    return 'parent-route-only';
  }
  const allowed = hostSelection.allowedModels;
  if (!Array.isArray(allowed) || allowed.length === 0) {
    fail('INVALID_MODEL_SELECTION_SETTINGS', 'Enabled Host settings require a non-empty exact route list');
  }
  const keys = new Set();
  for (const item of allowed) {
    if (!record(item) || !nonEmpty(item.provider) || !nonEmpty(item.model)) {
      fail('INVALID_MODEL_SELECTION_SETTINGS', 'Host allowedModels contains a malformed route');
    }
    const key = routeKey(item);
    if (keys.has(key)) fail('INVALID_MODEL_SELECTION_SETTINGS', 'Host allowedModels contains a duplicate route');
    keys.add(key);
  }
  if (!keys.has(targetKey)) fail('HOST_ROUTE_DENIED', 'The exact provider/model pair is absent from the Host allowlist');
  return 'host-allowlist';
}

function capabilityFor(capabilities, target) {
  if (!Array.isArray(capabilities?.models)) fail('INVALID_CAPABILITIES', 'Expected a models capability snapshot');
  const expected = routeKey(target);
  const found = capabilities.models.filter(model => routeKey(model, 'capability') === expected);
  if (found.length > 1) fail('INVALID_CAPABILITIES', 'The snapshot contains duplicate exact model routes');
  if (found.length === 0 || found[0].available !== true) {
    fail('MODEL_UNAVAILABLE', 'The selected exact model route is unavailable; no fallback is performed');
  }
  const capability = found[0];
  if (!Array.isArray(capability.reasoningEfforts)
      || capability.reasoningEfforts.some(effort => !nonEmpty(effort))
      || new Set(capability.reasoningEfforts).size !== capability.reasoningEfforts.length) {
    fail('INVALID_CAPABILITIES', 'Model efforts must be a list of unique exact identifiers');
  }
  return capability;
}

/**
 * Proposed policy decision for a future DSH adapter. The adapter must re-read
 * live Host authority and model capabilities immediately before dispatch.
 */
export function resolveRoute({ config, presetId = config?.defaultPreset, role, risk = 'normal', capabilities, hostSelection, parentRoute }) {
  if (!ROLES.includes(role)) fail('UNKNOWN_ROLE', `Unknown role: ${role}`);
  if (!['normal', 'high'].includes(risk)) fail('INVALID_RISK', 'risk must be normal or high');
  const preset = presetFor(config, presetId);
  let lane = preset.roles?.[role];
  const escalation = presetId === 'economy' && role === 'reviewer' && risk === 'high';
  if (escalation) lane = 'codex';
  if (!LANES.includes(lane)) fail('INVALID_CONFIG', 'The selected role has no configured lane');
  const target = config.models?.[lane];
  routeKey(target, 'configured model');
  const authority = assertHostAllows(target, hostSelection, parentRoute);
  const capability = capabilityFor(capabilities, target);
  const effort = preset.reasoningEfforts?.[lane];
  if (!nonEmpty(effort) || !capability.reasoningEfforts.includes(effort)) {
    fail('UNSUPPORTED_REASONING_EFFORT', `${target.provider}/${target.model} does not advertise effort ${effort}`);
  }
  if (!Number.isSafeInteger(preset.maxActiveChildren) || preset.maxActiveChildren < 1) {
    fail('INVALID_CONFIG', 'maxActiveChildren must be a positive safe integer');
  }
  return {
    kind: 'offline-route-decision',
    presetId,
    role,
    lane,
    agentOptions: { provider: target.provider, model: target.model, reasoningEffort: effort },
    authority,
    capabilitySource: capabilities.fixtureOnly === true ? 'synthetic-fixture' : 'caller-supplied-snapshot',
    requiresRuntimeRevalidation: true,
    maxActiveChildren: preset.maxActiveChildren,
    escalation: escalation ? 'High-risk review uses the Codex lane and increases expected Codex share.' : null,
    warnings: [
      ...(capabilities.fixtureOnly === true ? ['Fixture validation proves offline behavior only.'] : []),
      'Workload shares are soft planning targets, not dispatch quotas.',
      'The scheduler must enforce the child limit; this function starts no agents.',
    ],
  };
}

/**
 * Post-run AU: w × (exclusive input + .1 cache read + cache write + 4 output) / 1000.
 * Reasoning is already contained in output. Effort multipliers apply only to
 * planning, never again to recorded output. Missing fields remain unknown.
 */
export function measureUsageAU(usage, modelWeight, { costModelVersion = DEFAULT_COST_MODEL_VERSION } = {}) {
  costVersion(costModelVersion);
  positive(modelWeight, 'modelWeight');
  if (!record(usage)) fail('INVALID_USAGE', 'Expected a normalized usage object');
  const unknownComponents = [], knownComponents = {}, notes = [];
  let subtotal = 0;
  for (const [field, tokenWeight] of Object.entries(TOKEN_WEIGHTS)) {
    const value = usage[field];
    if (value === undefined || value === null) {
      unknownComponents.push(field);
      continue;
    }
    if (!Number.isFinite(value) || value < 0) fail('INVALID_USAGE', `${field} must be a non-negative finite number or absent`);
    if (field === 'inputTokens' && usage.inputTokenSemantics !== 'exclusive') {
      unknownComponents.push(field);
      notes.push('inputTokens accounting is unconfirmed; normalize cache-inclusive input before counting it.');
      continue;
    }
    const contribution = modelWeight * value * tokenWeight / 1000;
    subtotal += contribution;
    knownComponents[field] = round(contribution);
  }
  const knownSubtotal = round(subtotal);
  const completeness = unknownComponents.length === 0;
  return {
    unit: 'AU',
    kind: 'observed-weighted',
    costModelVersion,
    coefficientsSnapshot: {
      modelWeight,
      tokenWeights: { ...TOKEN_WEIGHTS },
      inputTokenSemantics: 'exclusive',
      outputIncludesReasoning: true,
    },
    coefficientsAreAssumptions: true,
    knownSubtotal,
    completeness,
    totalAU: completeness ? knownSubtotal : null,
    unknownComponents,
    knownComponents,
    ignoredComponents: ['reasoningTokens', 'reasoningEffort', 'totalTokens'].filter(field => own(usage, field)),
    notes,
  };
}
