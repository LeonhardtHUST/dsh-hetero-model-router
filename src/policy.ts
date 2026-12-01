/**
 * Pure heterogeneous routing policy and AU accounting.
 *
 * This module deliberately has no DeepSeek Harness runtime imports. It accepts
 * detached snapshots and returns decisions; all permission, capability and
 * persistence claims remain host-side concerns.
 *
 * Fact/design status:
 * - F: DSH exposes exact provider/model routes and per-model reasoning efforts.
 * - D: tiers, role bindings, soft workload shares and AU coefficients here are
 *   project design assumptions until calibrated with real usage.
 */

export const TIER_IDS = ['quality', 'default', 'economy'] as const
export type TierId = (typeof TIER_IDS)[number]

export const ROLE_IDS = ['scout', 'builder', 'architect', 'reviewer'] as const
export type RoleId = (typeof ROLE_IDS)[number]

export const LANE_IDS = ['codex', 'flash'] as const
export type LaneId = (typeof LANE_IDS)[number]

export const RISK_LEVELS = ['normal', 'high', 'critical'] as const
export type RiskLevel = (typeof RISK_LEVELS)[number]

export const COST_MODEL_VERSION = 'au-v1-prior-2026-12-01'
export const PLANNING_WORKLOAD = 100

/** One exact provider/model/reasoning-effort route. */
export interface Route {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort: string
}

/** One logical lane binding. User-visible aliases are separate from exact ids. */
export interface ModelSlot {
  readonly lane: LaneId
  readonly provider: string
  readonly model: string
  readonly alias: string
  readonly efforts: readonly string[]
  readonly defaultEffort: string
  readonly resolutionStatus: 'resolved' | 'unresolved' | 'missing'
}

/** A role's routing source. */
export type RoleBinding =
  | { readonly mode: 'policy'; readonly lane: LaneId; readonly effort?: string }
  | { readonly mode: 'fixed'; readonly route: Route }
  | { readonly mode: 'inherit' }

/** Escalate a role when the caller marks the task risky. */
export interface EscalationRule {
  readonly role: RoleId
  readonly minRisk: Exclude<RiskLevel, 'normal'>
  readonly lane: LaneId
  readonly effort: string
  readonly reason: string
}

/** One collaboration tier. Shares are soft workload targets, never quotas. */
export interface TierPolicy {
  readonly id: TierId
  readonly name: string
  readonly rootLane: LaneId
  readonly codexShare: number
  readonly codexEffort: string
  readonly flashEffort: string
  readonly maxActiveChildren: number
  readonly roles: Readonly<Record<RoleId, RoleBinding>>
  readonly escalations: readonly EscalationRule[]
}

/** AU coefficient snapshot for one frozen cost-model version. */
export interface CostModel {
  readonly version: string
  readonly modelWeights: Readonly<Record<LaneId, number>>
  readonly effortWeights: Readonly<Record<LaneId, Readonly<Record<string, number>>>>
  readonly tokenWeights: {
    readonly inputTokens: number
    readonly cacheReadTokens: number
    readonly cacheWriteTokens: number
    readonly outputTokens: number
  }
}

/** Complete editable router input used by pure decisions. */
export interface RouterConfig {
  readonly slots: Readonly<Record<LaneId, ModelSlot>>
  readonly tiers: Readonly<Record<TierId, TierPolicy>>
  readonly costModel: CostModel
  readonly roleWorkloads: Readonly<Record<RoleId, number>>
}

/** Capability snapshot, normally resolved from the live LLM catalog. */
export interface ModelCapability {
  readonly available: boolean
  readonly efforts: readonly string[]
  readonly inputModalities?: readonly string[]
  readonly contextWindow?: number
}

export type CapabilityCatalog = Readonly<Record<string, Readonly<Record<string, ModelCapability>>>>

/** Exact provider/model pair allowed by the Host model-selection policy. */
export interface AllowedRoute {
  readonly provider: string
  readonly model: string
}

/** Host-derived authorization snapshot for explicit child model selection. */
export type HostRoutePolicy =
  | { readonly mode: 'allowlist'; readonly routes: readonly AllowedRoute[] }
  | { readonly mode: 'parent-only' }

export type RouterErrorCode =
  | 'TEAM_CONFIG_INVALID'
  | 'TEAM_ROLE_UNKNOWN'
  | 'TEAM_MODEL_UNRESOLVED'
  | 'TEAM_EFFORT_REQUIRED'
  | 'TEAM_EFFORT_UNSUPPORTED'
  | 'TEAM_HOST_ROUTE_DENIED'
  | 'TEAM_PARENT_ROUTE_REQUIRED'
  | 'TEAM_BUDGET_EXHAUSTED'
  | 'TEAM_CAPACITY_EXHAUSTED'
  | 'TEAM_LEDGER_CONFLICT'

/** Stable diagnostic carrying a project-owned code. */
export class RouterError extends Error {
  readonly code: RouterErrorCode

  constructor(code: RouterErrorCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'RouterError'
    this.code = code
  }
}

/** Normalize an exact provider/model pair for equality checks. */
export function routeKey(route: Pick<Route, 'provider' | 'model'>): string {
  return `${route.provider}\u0000${route.model}`
}

/** Deep-copy a route so callers cannot mutate policy state through a result. */
export function cloneRoute(route: Route): Route {
  return {
    provider: route.provider,
    model: route.model,
    reasoningEffort: route.reasoningEffort,
  }
}

/** Detached lane lookup by exact route. */
export function laneForRoute(config: RouterConfig, route: Pick<Route, 'provider' | 'model'>): LaneId | undefined {
  for (const lane of LANE_IDS) {
    const slot = config.slots[lane]
    if (slot.provider === route.provider && slot.model === route.model) return lane
  }
  return undefined
}

/** Effort supported by a capability snapshot, if capabilities are known. */
export function supportsEffort(capability: ModelCapability | undefined, effort: string): boolean {
  if (capability === undefined || !capability.available) return false
  return capability.efforts.includes(effort)
}

function assertNonEmpty(value: unknown, field: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RouterError('TEAM_CONFIG_INVALID', `${field} must be a non-empty string`)
  }
}

function roundAU(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

function assertNonNegative(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RouterError('TEAM_CONFIG_INVALID', `${field} must be a finite non-negative number`)
  }
}

function assertPositive(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RouterError('TEAM_CONFIG_INVALID', `${field} must be a finite positive number`)
  }
}

function riskRank(risk: RiskLevel): number {
  return RISK_LEVELS.indexOf(risk)
}

/** Validate the complete editable policy before it can steer a call. */
export function validateRouterConfig(config: RouterConfig): void {
  for (const lane of LANE_IDS) {
    const slot = config.slots[lane]
    assertNonEmpty(slot.provider, `slots.${lane}.provider`)
    assertNonEmpty(slot.model, `slots.${lane}.model`)
    assertNonEmpty(slot.alias, `slots.${lane}.alias`)
    assertNonEmpty(slot.defaultEffort, `slots.${lane}.defaultEffort`)
    if (!slot.efforts.includes(slot.defaultEffort)) {
      throw new RouterError('TEAM_CONFIG_INVALID', `slots.${lane}.defaultEffort is not listed in efforts`)
    }
  }
  for (const tierId of TIER_IDS) {
    const tier = config.tiers[tierId]
    if (tier.id !== tierId) throw new RouterError('TEAM_CONFIG_INVALID', `tiers.${tierId}.id must be "${tierId}"`)
    assertNonEmpty(tier.name, `tiers.${tierId}.name`)
    if (!Number.isFinite(tier.codexShare) || tier.codexShare < 0 || tier.codexShare > 1) {
      throw new RouterError('TEAM_CONFIG_INVALID', `tiers.${tierId}.codexShare must be between 0 and 1`)
    }
    assertNonEmpty(tier.codexEffort, `tiers.${tierId}.codexEffort`)
    assertNonEmpty(tier.flashEffort, `tiers.${tierId}.flashEffort`)
    if (!Number.isSafeInteger(tier.maxActiveChildren) || tier.maxActiveChildren < 1) {
      throw new RouterError('TEAM_CONFIG_INVALID', `tiers.${tierId}.maxActiveChildren must be a positive integer`)
    }
    for (const role of ROLE_IDS) {
      const binding = tier.roles[role]
      if (binding.mode === 'fixed') {
        assertNonEmpty(binding.route.provider, `tiers.${tierId}.roles.${role}.route.provider`)
        assertNonEmpty(binding.route.model, `tiers.${tierId}.roles.${role}.route.model`)
        assertNonEmpty(binding.route.reasoningEffort, `tiers.${tierId}.roles.${role}.route.reasoningEffort`)
      } else if (binding.mode === 'policy') {
        if (binding.lane !== 'codex' && binding.lane !== 'flash') {
          throw new RouterError('TEAM_CONFIG_INVALID', `tiers.${tierId}.roles.${role}.lane is invalid`)
        }
        if (binding.effort !== undefined) assertNonEmpty(binding.effort, `tiers.${tierId}.roles.${role}.effort`)
      } else if (binding.mode !== 'inherit') {
        throw new RouterError('TEAM_CONFIG_INVALID', `tiers.${tierId}.roles.${role}.mode is invalid`)
      }
    }
  }
  assertNonEmpty(config.costModel.version, 'costModel.version')
  for (const lane of LANE_IDS) {
    assertPositive(config.costModel.modelWeights[lane], `costModel.modelWeights.${lane}`)
    for (const [effort, weight] of Object.entries(config.costModel.effortWeights[lane])) {
      assertNonEmpty(effort, `costModel.effortWeights.${lane} effort`)
      assertPositive(weight, `costModel.effortWeights.${lane}.${effort}`)
    }
  }
  for (const [field, weight] of Object.entries(config.costModel.tokenWeights)) {
    assertNonNegative(weight, `costModel.tokenWeights.${field}`)
  }
  for (const role of ROLE_IDS) assertPositive(config.roleWorkloads[role], `roleWorkloads.${role}`)
}

/** Planned AU for one complete tier under the frozen reference workload. */
export function planningAUForTier(
  tier: TierPolicy,
  costModel: CostModel,
  baselineWork: number = PLANNING_WORKLOAD,
): number {
  assertNonNegative(baselineWork, 'baselineWork')
  const codexWeight = costModel.modelWeights.codex
  const flashWeight = costModel.modelWeights.flash
  const codexK = costModel.effortWeights.codex[tier.codexEffort]
  const flashK = costModel.effortWeights.flash[tier.flashEffort]
  if (codexK === undefined) throw new RouterError('TEAM_CONFIG_INVALID', `missing Codex effort weight for "${tier.codexEffort}"`)
  if (flashK === undefined) throw new RouterError('TEAM_CONFIG_INVALID', `missing Flash effort weight for "${tier.flashEffort}"`)
  return roundAU(baselineWork * (tier.codexShare * codexWeight * codexK + (1 - tier.codexShare) * flashWeight * flashK))
}

export interface TierEstimateReport {
  readonly unit: 'AU'
  readonly kind: 'planned'
  readonly status: 'prior-unvalidated'
  readonly costModelVersion: string
  readonly referenceWorkload: number
  readonly estimates: Readonly<Record<TierId, number>>
  readonly monotonic: boolean
  readonly warnings: readonly string[]
}

/** Compare the three tiers under one shared coefficient snapshot. */
export function estimateTiers(config: RouterConfig, baselineWork: number = PLANNING_WORKLOAD): TierEstimateReport {
  validateRouterConfig(config)
  const estimates = Object.fromEntries(
    TIER_IDS.map(tierId => [tierId, planningAUForTier(config.tiers[tierId], config.costModel, baselineWork)]),
  ) as Record<TierId, number>
  const monotonic = estimates.quality > estimates.default && estimates.default > estimates.economy
  return {
    unit: 'AU',
    kind: 'planned',
    status: 'prior-unvalidated',
    costModelVersion: config.costModel.version,
    referenceWorkload: baselineWork,
    estimates,
    monotonic,
    warnings: monotonic
      ? ['Coefficients are engineering priors; they do not represent quota or money.']
      : ['The current shares/weights break quality > default > economy ordering; save as a custom configuration.'],
  }
}

export interface ResolveRouteInput {
  readonly config: RouterConfig
  readonly tierId: TierId
  readonly role: RoleId
  readonly risk?: RiskLevel
  readonly capabilities: CapabilityCatalog
  readonly hostPolicy: HostRoutePolicy
  readonly parentRoute?: Route
  readonly policyRevision: number
  readonly decisionId: string
  readonly baselineWork?: number
}

/** One auditable preflight route decision. */
export interface RouteDecision {
  readonly kind: 'route-decision'
  readonly decisionId: string
  readonly tier: TierId
  readonly role: RoleId
  readonly risk: RiskLevel
  readonly lane: LaneId | null
  readonly bindingMode: RoleBinding['mode']
  readonly route: Route
  readonly authority: HostRoutePolicy['mode']
  readonly policyRevision: number
  readonly costModelVersion: string
  readonly baselineWork: number
  readonly predictedAU: number
  readonly escalation: { readonly reason: string } | null
  readonly warnings: readonly string[]
  readonly requiresRuntimeRevalidation: true
}

function bindingForRole(tier: TierPolicy, role: RoleId, risk: RiskLevel): { binding: RoleBinding; reason?: string } {
  const rule = tier.escalations.find(candidate => candidate.role === role && riskRank(risk) >= riskRank(candidate.minRisk))
  if (rule !== undefined) {
    return {
      binding: { mode: 'policy', lane: rule.lane, effort: rule.effort },
      reason: rule.reason,
    }
  }
  return { binding: tier.roles[role] }
}

/** Exact route selected by one role binding before authorization/capability checks. */
export function routeForBinding(
  config: RouterConfig,
  tier: TierPolicy,
  binding: RoleBinding,
  parentRoute?: Route,
): Route {
  if (binding.mode === 'inherit') {
    if (parentRoute === undefined) {
      throw new RouterError('TEAM_PARENT_ROUTE_REQUIRED', 'inherit binding requires a known exact parent route')
    }
    return cloneRoute(parentRoute)
  }
  if (binding.mode === 'fixed') return cloneRoute(binding.route)
  const slot = config.slots[binding.lane]
  const effort = binding.effort ?? (binding.lane === 'codex' ? tier.codexEffort : tier.flashEffort)
  return { provider: slot.provider, model: slot.model, reasoningEffort: effort }
}

function assertHostAuthorized(route: Route, hostPolicy: HostRoutePolicy, parentRoute: Route | undefined): void {
  if (hostPolicy.mode === 'parent-only') {
    if (parentRoute === undefined) {
      throw new RouterError('TEAM_PARENT_ROUTE_REQUIRED', 'Host model selection is disabled and the parent route is unknown')
    }
    if (route.provider !== parentRoute.provider || route.model !== parentRoute.model) {
      throw new RouterError(
        'TEAM_HOST_ROUTE_DENIED',
        'Host model selection is absent or disabled; only the exact parent route is permitted',
      )
    }
    return
  }
  const allowed = hostPolicy.routes.some(candidate => candidate.provider === route.provider && candidate.model === route.model)
  if (!allowed) {
    throw new RouterError(
      'TEAM_HOST_ROUTE_DENIED',
      `route "${route.provider}/${route.model}" is not in the Host model-selection allowlist`,
    )
  }
}

/** Resolve and fully validate one exact role route. */
export function resolveRoute(input: ResolveRouteInput): RouteDecision {
  validateRouterConfig(input.config)
  if (!TIER_IDS.includes(input.tierId)) throw new RouterError('TEAM_CONFIG_INVALID', `unknown tier "${String(input.tierId)}"`)
  if (!ROLE_IDS.includes(input.role)) throw new RouterError('TEAM_ROLE_UNKNOWN', `unknown role "${String(input.role)}"`)
  const tier = input.config.tiers[input.tierId]
  const risk = input.risk ?? 'normal'
  if (!RISK_LEVELS.includes(risk)) throw new RouterError('TEAM_CONFIG_INVALID', `unknown risk level "${String(risk)}"`)
  const { binding, reason } = bindingForRole(tier, input.role, risk)
  const route = routeForBinding(input.config, tier, binding, input.parentRoute)
  if (route.reasoningEffort.trim().length === 0) {
    throw new RouterError('TEAM_EFFORT_REQUIRED', 'formal delegation routes must carry an explicit reasoning effort')
  }
  const capability = input.capabilities[route.provider]?.[route.model]
  if (capability === undefined || !capability.available) {
    throw new RouterError('TEAM_MODEL_UNRESOLVED', `exact model "${route.provider}/${route.model}" is unavailable or unresolved`)
  }
  if (!capability.efforts.includes(route.reasoningEffort)) {
    throw new RouterError(
      'TEAM_EFFORT_UNSUPPORTED',
      `model "${route.provider}/${route.model}" does not support effort "${route.reasoningEffort}"`,
    )
  }
  assertHostAuthorized(route, input.hostPolicy, input.parentRoute)

  const lane = laneForRoute(input.config, route)
  const warnings: string[] = []
  if (lane === undefined) warnings.push('Route does not match a configured logical lane; cost uses neutral fallback weights.')
  const modelWeight = lane === undefined ? 1 : input.config.costModel.modelWeights[lane]
  const effortWeight = lane === undefined ? 1 : input.config.costModel.effortWeights[lane]?.[route.reasoningEffort]
  if (lane !== undefined && effortWeight === undefined) {
    throw new RouterError('TEAM_EFFORT_UNSUPPORTED', `no AU effort weight for lane "${lane}" effort "${route.reasoningEffort}"`)
  }
  const baselineWork = input.baselineWork ?? input.config.roleWorkloads[input.role]
  assertPositive(baselineWork, 'baselineWork')
  return {
    kind: 'route-decision',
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
    escalation: reason === undefined ? null : { reason },
    warnings,
    requiresRuntimeRevalidation: true,
  }
}

/** Root model route for one tier. */
export function rootRouteForTier(config: RouterConfig, tierId: TierId): Route {
  const tier = config.tiers[tierId]
  const slot = config.slots[tier.rootLane]
  return {
    provider: slot.provider,
    model: slot.model,
    reasoningEffort: tier.rootLane === 'codex' ? tier.codexEffort : tier.flashEffort,
  }
}

/** One role's route or its per-role preflight diagnostic. */
export interface RouteTableRow {
  readonly role: RoleId
  readonly lane: LaneId | null
  readonly bindingMode: RoleBinding['mode'] | null
  readonly route: Route | null
  readonly predictedAU: number | null
  readonly error: { readonly code: RouterErrorCode; readonly message: string } | null
}

export interface RouteTable {
  readonly kind: 'route-table'
  readonly tier: TierId
  readonly tierName: string
  readonly rootRoute: Route
  readonly maxActiveChildren: number
  readonly plan: TierEstimateReport
  readonly roles: readonly RouteTableRow[]
  readonly warnings: readonly string[]
  readonly requiresRuntimeRevalidation: true
}

/** Build the read-only route table after applying the same resolution rules. */
export function routeTable(input: {
  readonly config: RouterConfig
  readonly tierId: TierId
  readonly capabilities: CapabilityCatalog
  readonly hostPolicy: HostRoutePolicy
  readonly parentRoute?: Route
  readonly policyRevision: number
}): RouteTable {
  const roles = ROLE_IDS.map((role, index): RouteTableRow => {
    try {
      const decision = resolveRoute({
        ...input,
        role,
        decisionId: `routes-${index + 1}`,
      })
      return {
        role,
        lane: decision.lane,
        bindingMode: decision.bindingMode,
        route: decision.route,
        predictedAU: decision.predictedAU,
        error: null,
      }
    } catch (error) {
      if (error instanceof RouterError) {
        return {
          role,
          lane: null,
          bindingMode: null,
          route: null,
          predictedAU: null,
          error: { code: error.code, message: error.message },
        }
      }
      throw error
    }
  })
  return {
    kind: 'route-table',
    tier: input.tierId,
    tierName: input.config.tiers[input.tierId].name,
    rootRoute: rootRouteForTier(input.config, input.tierId),
    maxActiveChildren: input.config.tiers[input.tierId].maxActiveChildren,
    plan: estimateTiers(input.config),
    roles,
    warnings: ['Role routes were validated against the supplied capability snapshot; dispatch must revalidate.'],
    requiresRuntimeRevalidation: true,
  }
}

/** Normalized DeepSeek Harness token usage; input categories are exclusive. */
export interface UsageSnapshot {
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly cacheReadTokens?: number
  readonly cacheWriteTokens?: number
  readonly reasoningTokens?: number
  readonly totalTokens?: number
}

export interface MeasureUsageOptions {
  readonly modelWeight: number
  readonly modelLane?: LaneId | null
  readonly costModelVersion?: string
  readonly tokenWeights?: CostModel['tokenWeights']
  readonly inputTokenSemantics?: 'exclusive' | 'inclusive'
  readonly outputIncludesReasoning?: boolean
}

export interface UsageMeasurement {
  readonly unit: 'AU'
  readonly kind: 'observed-weighted'
  readonly costModelVersion: string
  readonly coefficientsSnapshot: {
    readonly modelWeight: number
    readonly modelLane: LaneId | null
    readonly tokenWeights: CostModel['tokenWeights']
    readonly inputTokenSemantics: 'exclusive'
    readonly outputIncludesReasoning: true
  }
  readonly coefficientsAreAssumptions: true
  readonly knownSubtotal: number
  readonly completeness: boolean
  readonly totalAU: number | null
  readonly unknownComponents: readonly string[]
  readonly knownComponents: Readonly<Record<string, number>>
  readonly ignoredComponents: readonly string[]
  readonly notes: readonly string[]
}

/** Measure one attempt's normalized usage without double-counting reasoning. */
export function measureUsageAU(usage: UsageSnapshot, options: MeasureUsageOptions): UsageMeasurement {
  if (options.inputTokenSemantics === 'inclusive') {
    throw new RouterError(
      'TEAM_CONFIG_INVALID',
      'usage.inputTokenSemantics must be normalized to exclusive before measuring AU',
    )
  }
  if (options.outputIncludesReasoning === false) {
    throw new RouterError('TEAM_CONFIG_INVALID', 'usage output must include reasoning before measuring AU')
  }
  assertPositive(options.modelWeight, 'modelWeight')
  const tokenWeights = options.tokenWeights ?? DEFAULT_COST_MODEL.tokenWeights
  const unknown: string[] = []
  const known: Record<string, number> = {}
  const remember = (field: keyof typeof tokenWeights, value: number | undefined): void => {
    if (value === undefined) {
      unknown.push(field)
      return
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new RouterError('TEAM_CONFIG_INVALID', `usage.${field} must be a finite non-negative number`)
    }
    const weighted = (value * tokenWeights[field]) / 1000
    known[field] = weighted
  }
  remember('inputTokens', usage.inputTokens)
  remember('cacheReadTokens', usage.cacheReadTokens)
  remember('cacheWriteTokens', usage.cacheWriteTokens)
  remember('outputTokens', usage.outputTokens)

  const knownSubtotal = roundAU(options.modelWeight * Object.values(known).reduce((sum, value) => sum + value, 0))
  const complete = unknown.length === 0
  return {
    unit: 'AU',
    kind: 'observed-weighted',
    costModelVersion: options.costModelVersion ?? COST_MODEL_VERSION,
    coefficientsSnapshot: {
      modelWeight: options.modelWeight,
      modelLane: options.modelLane ?? null,
      tokenWeights,
      inputTokenSemantics: 'exclusive',
      outputIncludesReasoning: true,
    },
    coefficientsAreAssumptions: true,
    knownSubtotal,
    completeness: complete,
    totalAU: complete ? knownSubtotal : null,
    unknownComponents: unknown,
    knownComponents: known,
    ignoredComponents: ['reasoningTokens', 'reasoningEffort', 'totalTokens'],
    notes: complete
      ? []
      : ['Missing token categories remain unknown; only the known subtotal is reported.'],
  }
}

/** Default D coefficients. Every number is editable and prior-unvalidated. */
export const DEFAULT_COST_MODEL: CostModel = {
  version: COST_MODEL_VERSION,
  modelWeights: { codex: 4, flash: 1 },
  effortWeights: {
    codex: { medium: 1.15, high: 1.5, xhigh: 2 },
    flash: { low: 1, high: 1.25, max: 1.8 },
  },
  tokenWeights: {
    inputTokens: 1,
    cacheReadTokens: 0.1,
    cacheWriteTokens: 1,
    outputTokens: 4,
  },
}

/** Default three-tier D policy. Soft shares are workload targets only. */
export const DEFAULT_ROUTER_CONFIG: RouterConfig = {
  slots: {
    codex: {
      lane: 'codex',
      provider: 'openai-codex',
      model: 'gpt-6.1-sol',
      alias: 'Codex',
      efforts: ['medium', 'high', 'xhigh'],
      defaultEffort: 'high',
      resolutionStatus: 'unresolved',
    },
    flash: {
      lane: 'flash',
      provider: 'dsh-opencode-go',
      model: 'deepseek-v4.1-flash',
      alias: 'DeepSeek flash',
      efforts: ['low', 'high', 'max'],
      defaultEffort: 'high',
      resolutionStatus: 'unresolved',
    },
  },
  tiers: {
    quality: {
      id: 'quality',
      name: '高质量',
      rootLane: 'codex',
      codexShare: 0.7,
      codexEffort: 'xhigh',
      flashEffort: 'max',
      maxActiveChildren: 4,
      roles: {
        scout: { mode: 'policy', lane: 'flash' },
        builder: { mode: 'policy', lane: 'codex' },
        architect: { mode: 'policy', lane: 'codex' },
        reviewer: { mode: 'policy', lane: 'codex' },
      },
      escalations: [],
    },
    default: {
      id: 'default',
      name: '默认',
      rootLane: 'codex',
      codexShare: 0.35,
      codexEffort: 'high',
      flashEffort: 'high',
      maxActiveChildren: 3,
      roles: {
        scout: { mode: 'policy', lane: 'flash' },
        builder: { mode: 'policy', lane: 'flash' },
        architect: { mode: 'policy', lane: 'codex' },
        reviewer: { mode: 'policy', lane: 'codex' },
      },
      escalations: [],
    },
    economy: {
      id: 'economy',
      name: '经济',
      rootLane: 'flash',
      codexShare: 0.1,
      codexEffort: 'medium',
      flashEffort: 'low',
      maxActiveChildren: 2,
      roles: {
        scout: { mode: 'policy', lane: 'flash' },
        builder: { mode: 'policy', lane: 'flash' },
        architect: { mode: 'policy', lane: 'codex' },
        reviewer: { mode: 'policy', lane: 'flash' },
      },
      escalations: [{
        role: 'reviewer',
        minRisk: 'high',
        lane: 'codex',
        effort: 'medium',
        reason: 'High-risk review escalates to the Codex lane; this raises the expected Codex share.',
      }],
    },
  },
  costModel: DEFAULT_COST_MODEL,
  roleWorkloads: { scout: 5, builder: 20, architect: 30, reviewer: 10 },
}

/** Agency 1.4.1 model-override bridge input. */
export interface AgencyDecision {
  readonly expertSlug: string
  readonly route: Route
}

/** Build real `summon_expert_team` model arguments without invoking the tool. */
export function buildAgencyTeamArguments(input: {
  readonly team: string
  readonly task: string
  readonly decisions: readonly AgencyDecision[]
}): {
  readonly team: string
  readonly task: string
  readonly member_models: readonly {
    readonly expert: string
    readonly provider: string
    readonly model: string
    readonly reasoning_effort: string
  }[]
} {
  assertNonEmpty(input.team, 'team')
  assertNonEmpty(input.task, 'task')
  const seen = new Set<string>()
  const memberModels = input.decisions.map((decision, index) => {
    assertNonEmpty(decision.expertSlug, `decisions[${index}].expertSlug`)
    if (seen.has(decision.expertSlug)) {
      throw new RouterError('TEAM_CONFIG_INVALID', `duplicate expert "${decision.expertSlug}"`)
    }
    seen.add(decision.expertSlug)
    assertNonEmpty(decision.route.provider, `decisions[${index}].route.provider`)
    assertNonEmpty(decision.route.model, `decisions[${index}].route.model`)
    assertNonEmpty(decision.route.reasoningEffort, `decisions[${index}].route.reasoningEffort`)
    return {
      expert: decision.expertSlug,
      provider: decision.route.provider,
      model: decision.route.model,
      reasoning_effort: decision.route.reasoningEffort,
    }
  })
  return { team: input.team, task: input.task, member_models: memberModels }
}

/** Legacy-compatible estimate helper. */
export function estimatePresets(config: RouterConfig): TierEstimateReport {
  return estimateTiers(config)
}
