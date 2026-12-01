/** Three lead presets plus one restricted worker preset. */
import type { Context } from '@deepseek-ai/cordis'
import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type { TierId } from '../policy.js'

type PluginRows = PresetDefinition['plugins']

function commonTools(options: { readonly lead: boolean }): PluginRows {
  return [
    {
      id: 'persona',
      name: '@deepseek-ai/dsh-persona',
      config: {
        prefix: 'You are a coding agent powered by the {{model}} model. '
          + 'Use the shared heterogeneous router for all managed delegation and report actual provider/model/effort evidence.',
      },
    },
    { id: 'agent-instructions', name: '@deepseek-ai/dsh-agent-instructions', config: { maxBytes: 65536 } },
    { id: 'time-context', name: '@deepseek-ai/dsh-time-context' },
    {
      id: 'tool-bash',
      name: '@deepseek-ai/dsh-tool-bash',
      disabled: process.platform === 'win32',
    },
    {
      id: 'tool-pwsh',
      name: '@deepseek-ai/dsh-tool-pwsh',
      disabled: process.platform !== 'win32',
    },
    {
      id: 'tool-fs',
      name: '@deepseek-ai/dsh-tool-fs',
      config: { applyPatch: false },
    },
    {
      id: 'tool-fs-search',
      name: '@deepseek-ai/dsh-tool-fs-search',
      config: { sampleOverCapGlobResults: false },
    },
    { id: 'tool-jobs', name: '@deepseek-ai/dsh-tool-jobs' },
    ...options.lead ? [
      { id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo', config: { allowParallelInProgress: true } },
      { id: 'tool-ask-user', name: '@deepseek-ai/dsh-tool-ask-user' },
      { id: 'tool-web', name: '@deepseek-ai/dsh-tool-web', config: { fetch: true, searchTimeoutMs: 60000 } },
      { id: 'tool-skill', name: '@deepseek-ai/dsh-tool-skill' },
      { id: 'present', name: '@deepseek-ai/dsh-tool-present' },
    ] as PluginRows : [],
  ]
}

const LEAD_DESCRIPTIONS: Record<TierId, string> = {
  quality: '高质量异构团队：按角色在 Codex 与 DeepSeek flash 间路由，保留独立复核与较高并发。',
  default: '默认异构团队：Codex 负责架构与关键复核，Flash 承担侦察、实现与常规审查。',
  economy: '经济异构团队：Flash 承担大部分工作，架构保留 Codex，高风险复核自动升级 Codex。',
}

/** The exact three preset ids the settings page and runtime understand. */
export const PRESET_IDS: Readonly<Record<TierId, string>> = {
  quality: 'hetero-quality',
  default: 'hetero-default',
  economy: 'hetero-economy',
}

export const WORKER_PRESET_ID = 'hetero-worker'

function leadDefinition(tier: TierId): PresetDefinition {
  return {
    id: PRESET_IDS[tier],
    name: tier === 'quality' ? '高质量' : tier === 'default' ? '默认' : '经济',
    description: LEAD_DESCRIPTIONS[tier],
    order: tier === 'quality' ? 20 : tier === 'default' ? 21 : 22,
    plugins: commonTools({ lead: true }),
  }
}

const workerDefinition: PresetDefinition = {
  id: WORKER_PRESET_ID,
  name: '异构工作单元',
  description: '由共享路由器启动的受限 worker；不提供团队管理或用户交互工具。',
  order: 29,
  plugins: commonTools({ lead: false }),
}

/** Register the preset roster and return one disposer for every definition. */
export async function registerHeteroPresets(ctx: Context): Promise<() => Promise<void>> {
  const disposers: (() => Promise<void>)[] = []
  for (const tier of ['quality', 'default', 'economy'] as const) {
    disposers.push(await ctx.agentPresets.register(leadDefinition(tier)))
  }
  disposers.push(await ctx.agentPresets.register(workerDefinition))
  return async () => {
    for (const dispose of disposers.reverse()) await dispose()
  }
}
