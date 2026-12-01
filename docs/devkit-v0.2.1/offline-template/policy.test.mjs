import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DEFAULT_COST_MODEL_VERSION, estimatePresets, resolveRoute, measureUsageAU } from './policy.mjs';

const readJson = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const config = await readJson('./presets.example.json');
const capabilities = await readJson('./capabilities.synthetic.json');
const parentRoute = config.models.codex;
const hostSelection = {
  enabled: true,
  allowedModels: Object.values(config.models).map(({ provider, model }) => ({ provider, model })),
};
const request = overrides => ({ config, capabilities, hostSelection, parentRoute, presetId: 'default', role: 'builder', ...overrides });
const codeIs = expected => error => error.code === expected;

test('reference assumptions produce the specified strictly ordered estimates', () => {
  const result = estimatePresets(config);
  assert.deepEqual(result.estimates, { quality: 614, default: 291.25, economy: 136 });
  assert.equal(result.monotonic, true);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.unit, 'AU');
  assert.equal(result.kind, 'planned');
  assert.equal(result.status, 'prior-unvalidated');
  assert.equal(result.costModelVersion, config.costModelVersion);
  assert.deepEqual(result.coefficientsSnapshot.modelWeights, config.planning.modelWeights);
});

test('changed positive weights expose a broken ordering without claiming real cost ordering', () => {
  const changed = structuredClone(config);
  changed.planning.modelWeights = { codex: 0.1, flash: 100 };
  const result = estimatePresets(changed);
  assert.equal(result.monotonic, false);
  assert.equal(result.warnings.length, 2);
  assert.equal(result.warnings[0].code, 'ESTIMATE_ORDER_CHANGED');
});

test('absent or disabled Host settings permit only the exact parent route', () => {
  assert.throws(() => resolveRoute(request({ hostSelection: undefined })), codeIs('HOST_ROUTE_DENIED'));
  assert.throws(() => resolveRoute(request({ hostSelection: { enabled: false } })), codeIs('HOST_ROUTE_DENIED'));
  const allowed = resolveRoute(request({ hostSelection: undefined, role: 'architect' }));
  assert.equal(allowed.authority, 'parent-route-only');
  assert.equal(allowed.agentOptions.model, 'gpt-6.1-sol');
});

test('Host allowlist uses exact provider/model pairs and rejects malformed policy', () => {
  const wrongProvider = { enabled: true, allowedModels: [{ provider: 'opencode-go', model: config.models.flash.model }] };
  assert.throws(() => resolveRoute(request({ hostSelection: wrongProvider })), codeIs('HOST_ROUTE_DENIED'));
  const wrongModel = { enabled: true, allowedModels: [{ provider: config.models.flash.provider, model: 'DeepSeek flash' }] };
  assert.throws(() => resolveRoute(request({ hostSelection: wrongModel })), codeIs('HOST_ROUTE_DENIED'));
  for (const host of [{ enabled: true, allowedModels: [] }, { enabled: true, allowedModels: [parentRoute, parentRoute] }, { enabled: true, allowedModels: [{}] }]) {
    assert.throws(() => resolveRoute(request({ hostSelection: host })), codeIs('INVALID_MODEL_SELECTION_SETTINGS'));
  }
});

test('an effort missing from the exact model capability is rejected', () => {
  const changed = structuredClone(capabilities);
  changed.models[0].reasoningEfforts = ['low', 'medium', 'high'];
  assert.throws(() => resolveRoute(request({ presetId: 'quality', capabilities: changed })), codeIs('UNSUPPORTED_REASONING_EFFORT'));
});

test('an unavailable selected model never silently falls back to another lane', () => {
  const changed = structuredClone(capabilities);
  changed.models = [changed.models[0]];
  assert.throws(() => resolveRoute(request({ capabilities: changed })), codeIs('MODEL_UNAVAILABLE'));
});

test('economy high-risk review explicitly plans a Codex escalation', () => {
  const result = resolveRoute(request({ presetId: 'economy', role: 'reviewer', risk: 'high' }));
  assert.equal(result.lane, 'codex');
  assert.equal(result.agentOptions.reasoningEffort, 'medium');
  assert.equal(result.maxActiveChildren, 2);
  assert.ok(result.escalation);
  assert.equal(result.requiresRuntimeRevalidation, true);
});

test('measured AU counts reasoning only within output and applies no effort multiplier', () => {
  const usage = { inputTokenSemantics: 'exclusive', inputTokens: 1000, cacheReadTokens: 200, cacheWriteTokens: 0, outputTokens: 100 };
  const result = measureUsageAU({ ...usage, reasoningTokens: 70, reasoningEffort: 'xhigh' }, 4);
  assert.equal(result.totalAU, 5.68);
  assert.equal(result.completeness, true);
  assert.equal(measureUsageAU({ ...usage, reasoningTokens: 90, reasoningEffort: 'low' }, 4).totalAU, 5.68);
});

test('missing usage is reported as an incomplete known subtotal', () => {
  const result = measureUsageAU({ inputTokenSemantics: 'exclusive', inputTokens: 1000, outputTokens: 100 }, 4);
  assert.equal(result.knownSubtotal, 5.6);
  assert.equal(result.completeness, false);
  assert.equal(result.totalAU, null);
  assert.deepEqual(result.unknownComponents, ['cacheReadTokens', 'cacheWriteTokens']);
});

test('unconfirmed input accounting stays unknown instead of double-counting cache', () => {
  const result = measureUsageAU({ inputTokens: 1200, cacheReadTokens: 200, cacheWriteTokens: 0, outputTokens: 100 }, 4);
  assert.equal(result.knownSubtotal, 1.68);
  assert.equal(result.completeness, false);
  assert.deepEqual(result.unknownComponents, ['inputTokens']);
});

test('usage results retain the cost version and actual coefficients independently', () => {
  const usage = { inputTokenSemantics: 'exclusive', inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
  const prior = measureUsageAU(usage, 4);
  assert.equal(prior.kind, 'observed-weighted');
  assert.equal(prior.costModelVersion, DEFAULT_COST_MODEL_VERSION);
  const changed = measureUsageAU(usage, 2.5, { costModelVersion: 'custom-calibration-1' });
  assert.equal(changed.costModelVersion, 'custom-calibration-1');
  assert.equal(changed.coefficientsSnapshot.modelWeight, 2.5);
  assert.deepEqual(changed.coefficientsSnapshot.tokenWeights, { inputTokens: 1, cacheReadTokens: 0.1, cacheWriteTokens: 1, outputTokens: 4 });
  assert.equal(changed.totalAU, 2.5);
  assert.throws(() => measureUsageAU(usage, 4, { costModelVersion: '' }), codeIs('INVALID_COST_MODEL_VERSION'));
});
