/** DeepSeek Harness host half of the heterogeneous model router. */
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-projection'
import type {} from '@deepseek-ai/dsh-settings'
import type {} from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-tools'
import { Config, readPluginConfig } from './config.js'
import { FileLedgerStore, BudgetLedger, ledgerPath } from '../ledger.js'
import { validateRouterConfig } from '../policy.js'
import { routerConfigFrom } from '../config.js'
import { DispatchMonitor } from './dispatch.js'
import { registerHeteroPresets } from './presets.js'
import { installSessionPolicy } from './session-policy.js'
import { HeteroModelRouterService } from './service.js'
import { registerRouterTools } from './tools.js'

/** Cordis plugin name; keep the row id and settings namespace in sync. */
export const name = 'hetero-model-router'
export const SETTINGS_NAMESPACE = 'hetero-model-router'

/** Services that must be present before this plugin can mount. */
export const inject = [
  'settings',
  'tools',
  'subagents',
  'llm',
  'agents',
  'agentPresets',
  'sessionProjections',
  'sessions',
]

/** Resolve $DSH_HOME without importing a web-only host service. */
function resolveDshHome(): string {
  return process.env.DSH_HOME ?? process.env.DSH_HOME_DIR ?? join(homedir(), '.dsh')
}

/** Mount the router host service, presets and model-facing tools. */
export async function apply(ctx: Context, config: Config): Promise<void> {
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber), 'hetero-model-router: custom settings page')
  const readConfig = () => readPluginConfig(config)
  try {
    validateRouterConfig(routerConfigFrom(readConfig()))
  } catch (error) {
    // Keep the settings page reachable so the user can repair invalid values.
    ctx.logger.error(
      'hetero-model-router: configuration is not dispatchable yet: %s',
      error instanceof Error ? error.message : String(error),
    )
  }

  let revision = 0
  ctx.on('settings/document-updated', (namespace, next) => {
    if (namespace === SETTINGS_NAMESPACE) revision = next
  })

  const home = resolveDshHome()
  const ledger = new BudgetLedger(new FileLedgerStore(ledgerPath(home)))
  await ledger.whenReady()
  if (readConfig().budget.recoverOrphansOnStart) {
    const recovered = await ledger.recoverOrphans()
    if (recovered.recovered > 0) {
      ctx.logger.warn('hetero-model-router: reconciled %s orphaned lease(s) from a previous Host process', String(recovered.recovered))
    }
  }

  const sessionPolicy = await installSessionPolicy(ctx, readConfig)
  new HeteroModelRouterService(ctx, {
    readConfig,
    sessionPolicy,
    ledger,
    policyRevision: () => revision,
  })
  const monitor = new DispatchMonitor(ctx, ledger, readConfig)
  ctx.effect(() => () => monitor.dispose(), 'hetero-model-router: dispatch monitor')

  let disposePresets: (() => Promise<void>) | undefined
  if (readConfig().delegation.registerPresets) {
    disposePresets = await registerHeteroPresets(ctx)
  }

  const disposeTools = await registerRouterTools({
    ctx,
    ledger,
    monitor,
    sessionPolicy,
    readConfig,
    policyRevision: () => revision,
  })

  ctx.effect(() => () => {
    disposeTools()
    if (disposePresets !== undefined) void disposePresets()
  }, 'hetero-model-router: tools and presets')

  ctx.logger.info(
    'hetero-model-router ready: namespace=%s home=%s presets=%s',
    SETTINGS_NAMESPACE,
    home,
    disposePresets === undefined ? 'disabled' : 'hetero-quality/default/economy/worker',
  )
}

export { Config }
