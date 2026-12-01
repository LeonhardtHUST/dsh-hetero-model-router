import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PLUGIN_CONFIG, mergePluginConfig, presetIdForTier, tierFromPresetId } from '../lib/config.js'

test('partial plugin configuration merges over complete defaults', () => {
  const merged = mergePluginConfig({
    defaultTier: 'economy',
    budget: { rootBudgetAU: 123 },
    delegation: { maxDepth: 2 },
  })
  assert.equal(merged.defaultTier, 'economy')
  assert.equal(merged.budget.rootBudgetAU, 123)
  assert.equal(merged.budget.recoverOrphansOnStart, DEFAULT_PLUGIN_CONFIG.budget.recoverOrphansOnStart)
  assert.equal(merged.delegation.maxDepth, 2)
  assert.equal(merged.delegation.provider, 'spawn')
  assert.equal(merged.slots.codex.provider, 'openai-codex')
})

test('invalid defaults fall back instead of producing an unroutable setting', () => {
  const merged = mergePluginConfig({
    defaultTier: 'nope',
    budget: { rootBudgetAU: -1 },
    delegation: { maxDepth: -4, provider: '  ' },
  })
  assert.equal(merged.defaultTier, 'default')
  assert.equal(merged.budget.rootBudgetAU, DEFAULT_PLUGIN_CONFIG.budget.rootBudgetAU)
  assert.equal(merged.delegation.maxDepth, DEFAULT_PLUGIN_CONFIG.delegation.maxDepth)
  assert.equal(merged.delegation.provider, 'spawn')
})

test('preset ids round-trip without embedding model identity', () => {
  for (const tier of ['quality', 'default', 'economy']) {
    assert.equal(tierFromPresetId(presetIdForTier(tier)), tier)
  }
  assert.equal(tierFromPresetId('standard'), undefined)
  assert.equal(tierFromPresetId('hetero-worker'), undefined)
})
