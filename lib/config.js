// src/policy.ts
var TIER_IDS = ["quality", "default", "economy"];
var COST_MODEL_VERSION = "au-v1-prior-2026-12-01";
var DEFAULT_COST_MODEL = {
  version: COST_MODEL_VERSION,
  modelWeights: { codex: 4, flash: 1 },
  effortWeights: {
    codex: { medium: 1.15, high: 1.5, xhigh: 2 },
    flash: { low: 1, high: 1.25, max: 1.8 }
  },
  tokenWeights: {
    inputTokens: 1,
    cacheReadTokens: 0.1,
    cacheWriteTokens: 1,
    outputTokens: 4
  }
};
var DEFAULT_ROUTER_CONFIG = {
  slots: {
    codex: {
      lane: "codex",
      provider: "openai-codex",
      model: "gpt-6.1-sol",
      alias: "Codex",
      efforts: ["medium", "high", "xhigh"],
      defaultEffort: "high",
      resolutionStatus: "unresolved"
    },
    flash: {
      lane: "flash",
      provider: "dsh-opencode-go",
      model: "deepseek-v4.1-flash",
      alias: "DeepSeek flash",
      efforts: ["low", "high", "max"],
      defaultEffort: "high",
      resolutionStatus: "unresolved"
    }
  },
  tiers: {
    quality: {
      id: "quality",
      name: "\u9AD8\u8D28\u91CF",
      rootLane: "codex",
      codexShare: 0.7,
      codexEffort: "xhigh",
      flashEffort: "max",
      maxActiveChildren: 4,
      roles: {
        scout: { mode: "policy", lane: "flash" },
        builder: { mode: "policy", lane: "codex" },
        architect: { mode: "policy", lane: "codex" },
        reviewer: { mode: "policy", lane: "codex" }
      },
      escalations: []
    },
    default: {
      id: "default",
      name: "\u9ED8\u8BA4",
      rootLane: "codex",
      codexShare: 0.35,
      codexEffort: "high",
      flashEffort: "high",
      maxActiveChildren: 3,
      roles: {
        scout: { mode: "policy", lane: "flash" },
        builder: { mode: "policy", lane: "flash" },
        architect: { mode: "policy", lane: "codex" },
        reviewer: { mode: "policy", lane: "codex" }
      },
      escalations: []
    },
    economy: {
      id: "economy",
      name: "\u7ECF\u6D4E",
      rootLane: "flash",
      codexShare: 0.1,
      codexEffort: "medium",
      flashEffort: "low",
      maxActiveChildren: 2,
      roles: {
        scout: { mode: "policy", lane: "flash" },
        builder: { mode: "policy", lane: "flash" },
        architect: { mode: "policy", lane: "codex" },
        reviewer: { mode: "policy", lane: "flash" }
      },
      escalations: [{
        role: "reviewer",
        minRisk: "high",
        lane: "codex",
        effort: "medium",
        reason: "High-risk review escalates to the Codex lane; this raises the expected Codex share."
      }]
    }
  },
  costModel: DEFAULT_COST_MODEL,
  roleWorkloads: { scout: 5, builder: 20, architect: 30, reviewer: 10 }
};

// src/config.ts
var DEFAULT_PLUGIN_CONFIG = {
  defaultTier: "default",
  slots: structuredClone(DEFAULT_ROUTER_CONFIG.slots),
  tiers: structuredClone(DEFAULT_ROUTER_CONFIG.tiers),
  costModel: structuredClone(DEFAULT_ROUTER_CONFIG.costModel),
  roleWorkloads: structuredClone(DEFAULT_ROUTER_CONFIG.roleWorkloads),
  budget: {
    rootBudgetAU: 5e3,
    recoverOrphansOnStart: true
  },
  delegation: {
    provider: "spawn",
    maxDepth: 1,
    registerPresets: true
  }
};
function isPlainObject(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function mergePlain(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override === void 0 ? structuredClone(base) : structuredClone(override);
  }
  const result = structuredClone(base);
  for (const [key, value] of Object.entries(override)) {
    if (value === void 0) continue;
    result[key] = key in result ? mergePlain(result[key], value) : structuredClone(value);
  }
  return result;
}
function mergePluginConfig(input) {
  const merged = mergePlain(DEFAULT_PLUGIN_CONFIG, input);
  if (!TIER_IDS.includes(merged.defaultTier)) merged.defaultTier = "default";
  if (!Number.isFinite(merged.budget.rootBudgetAU) || merged.budget.rootBudgetAU <= 0) {
    merged.budget.rootBudgetAU = DEFAULT_PLUGIN_CONFIG.budget.rootBudgetAU;
  }
  if (!Number.isSafeInteger(merged.delegation.maxDepth) || merged.delegation.maxDepth < 0) {
    merged.delegation.maxDepth = DEFAULT_PLUGIN_CONFIG.delegation.maxDepth;
  }
  if (typeof merged.delegation.provider !== "string" || merged.delegation.provider.trim() === "") {
    merged.delegation.provider = DEFAULT_PLUGIN_CONFIG.delegation.provider;
  }
  return merged;
}
function routerConfigFrom(config) {
  return {
    slots: structuredClone(config.slots),
    tiers: structuredClone(config.tiers),
    costModel: structuredClone(config.costModel),
    roleWorkloads: structuredClone(config.roleWorkloads)
  };
}
function tierFromPresetId(presetId) {
  if (presetId === "hetero-quality" || presetId === "hetero-default" || presetId === "hetero-economy") {
    return presetId.slice("hetero-".length);
  }
  return void 0;
}
function presetIdForTier(tier) {
  return `hetero-${tier}`;
}
export {
  DEFAULT_PLUGIN_CONFIG,
  mergePluginConfig,
  presetIdForTier,
  routerConfigFrom,
  tierFromPresetId
};
//# sourceMappingURL=config.js.map
