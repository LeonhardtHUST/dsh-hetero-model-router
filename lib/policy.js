// src/policy.ts
var TIER_IDS = ["quality", "default", "economy"];
var ROLE_IDS = ["scout", "builder", "architect", "reviewer"];
var LANE_IDS = ["codex", "flash"];
var RISK_LEVELS = ["normal", "high", "critical"];
var COST_MODEL_VERSION = "au-v1-prior-2026-12-01";
var PLANNING_WORKLOAD = 100;
var RouterError = class extends Error {
  code;
  constructor(code, message, options) {
    super(message, options);
    this.name = "RouterError";
    this.code = code;
  }
};
function routeKey(route) {
  return `${route.provider}\0${route.model}`;
}
function cloneRoute(route) {
  return {
    provider: route.provider,
    model: route.model,
    reasoningEffort: route.reasoningEffort
  };
}
function laneForRoute(config, route) {
  for (const lane of LANE_IDS) {
    const slot = config.slots[lane];
    if (slot.provider === route.provider && slot.model === route.model) return lane;
  }
  return void 0;
}
function supportsEffort(capability, effort) {
  if (capability === void 0 || !capability.available) return false;
  return capability.efforts.includes(effort);
}
function assertNonEmpty(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RouterError("TEAM_CONFIG_INVALID", `${field} must be a non-empty string`);
  }
}
function roundAU(value) {
  return Math.round(value * 1e6) / 1e6;
}
function assertNonNegative(value, field) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RouterError("TEAM_CONFIG_INVALID", `${field} must be a finite non-negative number`);
  }
}
function assertPositive(value, field) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RouterError("TEAM_CONFIG_INVALID", `${field} must be a finite positive number`);
  }
}
function riskRank(risk) {
  return RISK_LEVELS.indexOf(risk);
}
function validateRouterConfig(config) {
  for (const lane of LANE_IDS) {
    const slot = config.slots[lane];
    assertNonEmpty(slot.provider, `slots.${lane}.provider`);
    assertNonEmpty(slot.model, `slots.${lane}.model`);
    assertNonEmpty(slot.alias, `slots.${lane}.alias`);
    assertNonEmpty(slot.defaultEffort, `slots.${lane}.defaultEffort`);
    if (!slot.efforts.includes(slot.defaultEffort)) {
      throw new RouterError("TEAM_CONFIG_INVALID", `slots.${lane}.defaultEffort is not listed in efforts`);
    }
  }
  for (const tierId of TIER_IDS) {
    const tier = config.tiers[tierId];
    if (tier.id !== tierId) throw new RouterError("TEAM_CONFIG_INVALID", `tiers.${tierId}.id must be "${tierId}"`);
    assertNonEmpty(tier.name, `tiers.${tierId}.name`);
    if (!Number.isFinite(tier.codexShare) || tier.codexShare < 0 || tier.codexShare > 1) {
      throw new RouterError("TEAM_CONFIG_INVALID", `tiers.${tierId}.codexShare must be between 0 and 1`);
    }
    assertNonEmpty(tier.codexEffort, `tiers.${tierId}.codexEffort`);
    assertNonEmpty(tier.flashEffort, `tiers.${tierId}.flashEffort`);
    if (!Number.isSafeInteger(tier.maxActiveChildren) || tier.maxActiveChildren < 1) {
      throw new RouterError("TEAM_CONFIG_INVALID", `tiers.${tierId}.maxActiveChildren must be a positive integer`);
    }
    for (const role of ROLE_IDS) {
      const binding = tier.roles[role];
      if (binding.mode === "fixed") {
        assertNonEmpty(binding.route.provider, `tiers.${tierId}.roles.${role}.route.provider`);
        assertNonEmpty(binding.route.model, `tiers.${tierId}.roles.${role}.route.model`);
        assertNonEmpty(binding.route.reasoningEffort, `tiers.${tierId}.roles.${role}.route.reasoningEffort`);
      } else if (binding.mode === "policy") {
        if (binding.lane !== "codex" && binding.lane !== "flash") {
          throw new RouterError("TEAM_CONFIG_INVALID", `tiers.${tierId}.roles.${role}.lane is invalid`);
        }
        if (binding.effort !== void 0) assertNonEmpty(binding.effort, `tiers.${tierId}.roles.${role}.effort`);
      } else if (binding.mode !== "inherit") {
        throw new RouterError("TEAM_CONFIG_INVALID", `tiers.${tierId}.roles.${role}.mode is invalid`);
      }
    }
  }
  assertNonEmpty(config.costModel.version, "costModel.version");
  for (const lane of LANE_IDS) {
    assertPositive(config.costModel.modelWeights[lane], `costModel.modelWeights.${lane}`);
    for (const [effort, weight] of Object.entries(config.costModel.effortWeights[lane])) {
      assertNonEmpty(effort, `costModel.effortWeights.${lane} effort`);
      assertPositive(weight, `costModel.effortWeights.${lane}.${effort}`);
    }
  }
  for (const [field, weight] of Object.entries(config.costModel.tokenWeights)) {
    assertNonNegative(weight, `costModel.tokenWeights.${field}`);
  }
  for (const role of ROLE_IDS) assertPositive(config.roleWorkloads[role], `roleWorkloads.${role}`);
}
function planningAUForTier(tier, costModel, baselineWork = PLANNING_WORKLOAD) {
  assertNonNegative(baselineWork, "baselineWork");
  const codexWeight = costModel.modelWeights.codex;
  const flashWeight = costModel.modelWeights.flash;
  const codexK = costModel.effortWeights.codex[tier.codexEffort];
  const flashK = costModel.effortWeights.flash[tier.flashEffort];
  if (codexK === void 0) throw new RouterError("TEAM_CONFIG_INVALID", `missing Codex effort weight for "${tier.codexEffort}"`);
  if (flashK === void 0) throw new RouterError("TEAM_CONFIG_INVALID", `missing Flash effort weight for "${tier.flashEffort}"`);
  return roundAU(baselineWork * (tier.codexShare * codexWeight * codexK + (1 - tier.codexShare) * flashWeight * flashK));
}
function estimateTiers(config, baselineWork = PLANNING_WORKLOAD) {
  validateRouterConfig(config);
  const estimates = Object.fromEntries(
    TIER_IDS.map((tierId) => [tierId, planningAUForTier(config.tiers[tierId], config.costModel, baselineWork)])
  );
  const monotonic = estimates.quality > estimates.default && estimates.default > estimates.economy;
  return {
    unit: "AU",
    kind: "planned",
    status: "prior-unvalidated",
    costModelVersion: config.costModel.version,
    referenceWorkload: baselineWork,
    estimates,
    monotonic,
    warnings: monotonic ? ["Coefficients are engineering priors; they do not represent quota or money."] : ["The current shares/weights break quality > default > economy ordering; save as a custom configuration."]
  };
}
function bindingForRole(tier, role, risk) {
  const rule = tier.escalations.find((candidate) => candidate.role === role && riskRank(risk) >= riskRank(candidate.minRisk));
  if (rule !== void 0) {
    return {
      binding: { mode: "policy", lane: rule.lane, effort: rule.effort },
      reason: rule.reason
    };
  }
  return { binding: tier.roles[role] };
}
function routeForBinding(config, tier, binding, parentRoute) {
  if (binding.mode === "inherit") {
    if (parentRoute === void 0) {
      throw new RouterError("TEAM_PARENT_ROUTE_REQUIRED", "inherit binding requires a known exact parent route");
    }
    return cloneRoute(parentRoute);
  }
  if (binding.mode === "fixed") return cloneRoute(binding.route);
  const slot = config.slots[binding.lane];
  const effort = binding.effort ?? (binding.lane === "codex" ? tier.codexEffort : tier.flashEffort);
  return { provider: slot.provider, model: slot.model, reasoningEffort: effort };
}
function assertHostAuthorized(route, hostPolicy, parentRoute) {
  if (hostPolicy.mode === "parent-only") {
    if (parentRoute === void 0) {
      throw new RouterError("TEAM_PARENT_ROUTE_REQUIRED", "Host model selection is disabled and the parent route is unknown");
    }
    if (route.provider !== parentRoute.provider || route.model !== parentRoute.model) {
      throw new RouterError(
        "TEAM_HOST_ROUTE_DENIED",
        "Host model selection is absent or disabled; only the exact parent route is permitted"
      );
    }
    return;
  }
  const allowed = hostPolicy.routes.some((candidate) => candidate.provider === route.provider && candidate.model === route.model);
  if (!allowed) {
    throw new RouterError(
      "TEAM_HOST_ROUTE_DENIED",
      `route "${route.provider}/${route.model}" is not in the Host model-selection allowlist`
    );
  }
}
function resolveRoute(input) {
  validateRouterConfig(input.config);
  if (!TIER_IDS.includes(input.tierId)) throw new RouterError("TEAM_CONFIG_INVALID", `unknown tier "${String(input.tierId)}"`);
  if (!ROLE_IDS.includes(input.role)) throw new RouterError("TEAM_ROLE_UNKNOWN", `unknown role "${String(input.role)}"`);
  const tier = input.config.tiers[input.tierId];
  const risk = input.risk ?? "normal";
  if (!RISK_LEVELS.includes(risk)) throw new RouterError("TEAM_CONFIG_INVALID", `unknown risk level "${String(risk)}"`);
  const { binding, reason } = bindingForRole(tier, input.role, risk);
  const route = routeForBinding(input.config, tier, binding, input.parentRoute);
  if (route.reasoningEffort.trim().length === 0) {
    throw new RouterError("TEAM_EFFORT_REQUIRED", "formal delegation routes must carry an explicit reasoning effort");
  }
  const capability = input.capabilities[route.provider]?.[route.model];
  if (capability === void 0 || !capability.available) {
    throw new RouterError("TEAM_MODEL_UNRESOLVED", `exact model "${route.provider}/${route.model}" is unavailable or unresolved`);
  }
  if (!capability.efforts.includes(route.reasoningEffort)) {
    throw new RouterError(
      "TEAM_EFFORT_UNSUPPORTED",
      `model "${route.provider}/${route.model}" does not support effort "${route.reasoningEffort}"`
    );
  }
  assertHostAuthorized(route, input.hostPolicy, input.parentRoute);
  const lane = laneForRoute(input.config, route);
  const warnings = [];
  if (lane === void 0) warnings.push("Route does not match a configured logical lane; cost uses neutral fallback weights.");
  const modelWeight = lane === void 0 ? 1 : input.config.costModel.modelWeights[lane];
  const effortWeight = lane === void 0 ? 1 : input.config.costModel.effortWeights[lane]?.[route.reasoningEffort];
  if (lane !== void 0 && effortWeight === void 0) {
    throw new RouterError("TEAM_EFFORT_UNSUPPORTED", `no AU effort weight for lane "${lane}" effort "${route.reasoningEffort}"`);
  }
  const baselineWork = input.baselineWork ?? input.config.roleWorkloads[input.role];
  assertPositive(baselineWork, "baselineWork");
  return {
    kind: "route-decision",
    decisionId: input.decisionId,
    tier: input.tierId,
    role: input.role,
    risk,
    lane: lane ?? null,
    bindingMode: binding.mode,
    route,
    authority: input.hostPolicy.mode,
    policyRevision: input.policyRevision,
    costModelVersion: input.config.costModel.version,
    baselineWork,
    predictedAU: roundAU(baselineWork * modelWeight * (effortWeight ?? 1)),
    escalation: reason === void 0 ? null : { reason },
    warnings,
    requiresRuntimeRevalidation: true
  };
}
function rootRouteForTier(config, tierId) {
  const tier = config.tiers[tierId];
  const slot = config.slots[tier.rootLane];
  return {
    provider: slot.provider,
    model: slot.model,
    reasoningEffort: tier.rootLane === "codex" ? tier.codexEffort : tier.flashEffort
  };
}
function routeTable(input) {
  const roles = ROLE_IDS.map((role, index) => {
    try {
      const decision = resolveRoute({
        ...input,
        role,
        decisionId: `routes-${index + 1}`
      });
      return {
        role,
        lane: decision.lane,
        bindingMode: decision.bindingMode,
        route: decision.route,
        predictedAU: decision.predictedAU,
        error: null
      };
    } catch (error) {
      if (error instanceof RouterError) {
        return {
          role,
          lane: null,
          bindingMode: null,
          route: null,
          predictedAU: null,
          error: { code: error.code, message: error.message }
        };
      }
      throw error;
    }
  });
  return {
    kind: "route-table",
    tier: input.tierId,
    tierName: input.config.tiers[input.tierId].name,
    rootRoute: rootRouteForTier(input.config, input.tierId),
    maxActiveChildren: input.config.tiers[input.tierId].maxActiveChildren,
    plan: estimateTiers(input.config),
    roles,
    warnings: ["Role routes were validated against the supplied capability snapshot; dispatch must revalidate."],
    requiresRuntimeRevalidation: true
  };
}
function measureUsageAU(usage, options) {
  if (options.inputTokenSemantics === "inclusive") {
    throw new RouterError(
      "TEAM_CONFIG_INVALID",
      "usage.inputTokenSemantics must be normalized to exclusive before measuring AU"
    );
  }
  if (options.outputIncludesReasoning === false) {
    throw new RouterError("TEAM_CONFIG_INVALID", "usage output must include reasoning before measuring AU");
  }
  assertPositive(options.modelWeight, "modelWeight");
  const tokenWeights = options.tokenWeights ?? DEFAULT_COST_MODEL.tokenWeights;
  const unknown = [];
  const known = {};
  const remember = (field, value) => {
    if (value === void 0) {
      unknown.push(field);
      return;
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RouterError("TEAM_CONFIG_INVALID", `usage.${field} must be a finite non-negative number`);
    }
    const weighted = value * tokenWeights[field] / 1e3;
    known[field] = weighted;
  };
  remember("inputTokens", usage.inputTokens);
  remember("cacheReadTokens", usage.cacheReadTokens);
  remember("cacheWriteTokens", usage.cacheWriteTokens);
  remember("outputTokens", usage.outputTokens);
  const knownSubtotal = roundAU(options.modelWeight * Object.values(known).reduce((sum, value) => sum + value, 0));
  const complete = unknown.length === 0;
  return {
    unit: "AU",
    kind: "observed-weighted",
    costModelVersion: options.costModelVersion ?? COST_MODEL_VERSION,
    coefficientsSnapshot: {
      modelWeight: options.modelWeight,
      modelLane: options.modelLane ?? null,
      tokenWeights,
      inputTokenSemantics: "exclusive",
      outputIncludesReasoning: true
    },
    coefficientsAreAssumptions: true,
    knownSubtotal,
    completeness: complete,
    totalAU: complete ? knownSubtotal : null,
    unknownComponents: unknown,
    knownComponents: known,
    ignoredComponents: ["reasoningTokens", "reasoningEffort", "totalTokens"],
    notes: complete ? [] : ["Missing token categories remain unknown; only the known subtotal is reported."]
  };
}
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
function buildAgencyTeamArguments(input) {
  assertNonEmpty(input.team, "team");
  assertNonEmpty(input.task, "task");
  const seen = /* @__PURE__ */ new Set();
  const memberModels = input.decisions.map((decision, index) => {
    assertNonEmpty(decision.expertSlug, `decisions[${index}].expertSlug`);
    if (seen.has(decision.expertSlug)) {
      throw new RouterError("TEAM_CONFIG_INVALID", `duplicate expert "${decision.expertSlug}"`);
    }
    seen.add(decision.expertSlug);
    assertNonEmpty(decision.route.provider, `decisions[${index}].route.provider`);
    assertNonEmpty(decision.route.model, `decisions[${index}].route.model`);
    assertNonEmpty(decision.route.reasoningEffort, `decisions[${index}].route.reasoningEffort`);
    return {
      expert: decision.expertSlug,
      provider: decision.route.provider,
      model: decision.route.model,
      reasoning_effort: decision.route.reasoningEffort
    };
  });
  return { team: input.team, task: input.task, member_models: memberModels };
}
function estimatePresets(config) {
  return estimateTiers(config);
}
export {
  COST_MODEL_VERSION,
  DEFAULT_COST_MODEL,
  DEFAULT_ROUTER_CONFIG,
  LANE_IDS,
  PLANNING_WORKLOAD,
  RISK_LEVELS,
  ROLE_IDS,
  RouterError,
  TIER_IDS,
  buildAgencyTeamArguments,
  cloneRoute,
  estimatePresets,
  estimateTiers,
  laneForRoute,
  measureUsageAU,
  planningAUForTier,
  resolveRoute,
  rootRouteForTier,
  routeForBinding,
  routeKey,
  routeTable,
  supportsEffort,
  validateRouterConfig
};
//# sourceMappingURL=policy.js.map
