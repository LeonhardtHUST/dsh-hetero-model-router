import { readFile } from 'node:fs/promises';
import { estimatePresets, resolveRoute, measureUsageAU } from './policy.mjs';

const readJson = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const config = await readJson('./presets.example.json');
const capabilities = await readJson('./capabilities.synthetic.json');
const parentRoute = config.models.codex;
// Synthetic Host authority used for this offline demo; this never updates DSH.
const hostSelection = {
  enabled: true,
  allowedModels: Object.values(config.models).map(({ provider, model }) => ({ provider, model })),
};

const decisions = ['quality', 'default', 'economy'].map(presetId => resolveRoute({
  config, presetId, role: 'builder', capabilities, hostSelection, parentRoute,
}));
let blocked;
try {
  resolveRoute({ config, presetId: 'default', role: 'builder', capabilities, parentRoute });
} catch (error) {
  blocked = { code: error.code, message: error.message };
}
const highRiskReview = resolveRoute({
  config, presetId: 'economy', role: 'reviewer', risk: 'high', capabilities, hostSelection, parentRoute,
});
const complete = measureUsageAU({
  inputTokenSemantics: 'exclusive', inputTokens: 1000,
  cacheReadTokens: 200, cacheWriteTokens: 0, outputTokens: 100,
  reasoningTokens: 70, reasoningEffort: 'high',
}, config.planning.modelWeights.codex, { costModelVersion: config.costModelVersion });
const incomplete = measureUsageAU({
  inputTokenSemantics: 'exclusive', inputTokens: 1000, outputTokens: 100,
}, config.planning.modelWeights.codex, { costModelVersion: config.costModelVersion });

console.log(JSON.stringify({
  warning: 'OFFLINE SYNTHETIC DEMO ONLY. No DSH agents or remote models are invoked.',
  planning: estimatePresets(config),
  builderDecisions: decisions,
  absentHostSetting: blocked,
  highRiskReview,
  measurement: { complete, incomplete },
}, null, 2));
