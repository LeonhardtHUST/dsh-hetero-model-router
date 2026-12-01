/** Browser half: a real settings.section page for the heterogeneous router. */
import * as React from 'react'
import {
  DEFAULT_PLUGIN_CONFIG,
  mergePluginConfig,
  type PluginConfig,
} from '../config.js'
import {
  LANE_IDS,
  ROLE_IDS,
  estimateTiers,
  validateRouterConfig,
  type LaneId,
  type RoleBinding,
  type RoleId,
  type RouterConfig,
  type TierId,
} from '../policy.js'

// Keep this string in sync with src/host/index.ts SETTINGS_NAMESPACE.
const NAMESPACE = 'hetero-model-router'
const TIER_IDS: readonly TierId[] = ['quality', 'default', 'economy']
const ROLE_LABELS: Record<RoleId, string> = {
  scout: '侦察 scout',
  builder: '实现 builder',
  architect: '架构 architect',
  reviewer: '复核 reviewer',
}
const LANE_LABELS: Record<LaneId, string> = { codex: 'Codex', flash: 'DeepSeek flash' }
const TIER_LABELS: Record<TierId, string> = { quality: '高质量', default: '默认', economy: '经济' }

interface ConfigFormSnapshot<T> {
  status: 'loading' | 'ready' | 'unavailable'
  value: T | undefined
  revision: number | undefined
  writable: boolean
}

interface ConfigForm<T> {
  getSnapshot(): ConfigFormSnapshot<T>
  subscribe(listener: () => void): () => void
  mutate(ops: readonly { op: 'set'; path: string[]; value: unknown }[], expectedRevision?: number): Promise<boolean>
}

interface ClientContext {
  configForms: { get<T>(namespace: string): ConfigForm<T> }
  slots: {
    inject(name: string, callback: () => () => void): void
    register(options: Record<string, unknown>, component: React.ComponentType): () => void
  }
}

function routerConfigOf(config: PluginConfig): RouterConfig {
  return {
    slots: config.slots,
    tiers: config.tiers,
    costModel: config.costModel,
    roleWorkloads: config.roleWorkloads,
  }
}

function useFormSnapshot<T>(form: ConfigForm<T>): ConfigFormSnapshot<T> {
  return React.useSyncExternalStore(
    listener => form.subscribe(listener),
    () => form.getSnapshot(),
    () => form.getSnapshot(),
  )
}

function fieldStyle(): React.CSSProperties {
  return {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 32,
    borderRadius: 7,
    border: '1px solid color-mix(in srgb, currentColor 24%, transparent)',
    background: 'color-mix(in srgb, currentColor 6%, transparent)',
    color: 'inherit',
    padding: '5px 8px',
    font: 'inherit',
  }
}

const sectionStyle: React.CSSProperties = {
  border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
  borderRadius: 12,
  padding: 16,
  marginBottom: 14,
  background: 'color-mix(in srgb, currentColor 3%, transparent)',
}

const buttonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 8,
  padding: '8px 14px',
  font: 'inherit',
  cursor: 'pointer',
  background: 'var(--dsh-accent, #4c8dff)',
  color: '#fff',
}

function cloneConfig(value: unknown): PluginConfig {
  return mergePluginConfig(value)
}

function num(value: string, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function TierCards(props: { config: PluginConfig; selected: TierId; onSelect: (tier: TierId) => void }): React.ReactElement {
  let report: ReturnType<typeof estimateTiers> | undefined
  let error: string | undefined
  try {
    report = estimateTiers(routerConfigOf(props.config))
  } catch (reason) {
    error = reason instanceof Error ? reason.message : String(reason)
  }
  return (
    <div style={sectionStyle}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0 }}>三档策略</h3>
          <p style={{ margin: '4px 0 0', opacity: .7, fontSize: 13 }}>
            Codex:Flash 是计划工作量软目标，不是调用配额。规划 AU 为未校准先验。
          </p>
        </div>
        <span style={{ fontSize: 12, opacity: .7 }}>cost model: {props.config.costModel.version}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 10, marginTop: 14 }}>
        {TIER_IDS.map(tierId => {
          const tier = props.config.tiers[tierId]
          const estimate = report?.estimates[tierId]
          const active = props.selected === tierId
          return (
            <button
              key={tierId}
              type="button"
              aria-pressed={active}
              onClick={() => props.onSelect(tierId)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                padding: 12,
                borderRadius: 10,
                color: 'inherit',
                background: active ? 'color-mix(in srgb, #4c8dff 16%, transparent)' : 'transparent',
                border: `1px solid ${active ? '#4c8dff' : 'color-mix(in srgb, currentColor 20%, transparent)'}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{tier.name}</strong>
                <span style={{ opacity: .7, fontSize: 12 }}>{tier.maxActiveChildren} child</span>
              </div>
              <div style={{ marginTop: 8, fontSize: 13 }}>根模型：{LANE_LABELS[tier.rootLane]}</div>
              <div style={{ marginTop: 4, fontSize: 13 }}>
                C:F = {Math.round(tier.codexShare * 100)}:{Math.round((1 - tier.codexShare) * 100)}
              </div>
              <div style={{ marginTop: 4, fontSize: 13 }}>
                Codex {tier.codexEffort} · Flash {tier.flashEffort}
              </div>
              <div style={{ marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>
                {estimate === undefined ? '—' : `${estimate.toFixed(2)} AU（B=100）`}
              </div>
            </button>
          )
        })}
      </div>
      {error !== undefined && <p style={{ color: '#ff9b9b', marginBottom: 0 }}>策略无效：{error}</p>}
      {report !== undefined && !report.monotonic && (
        <p style={{ color: '#ffc46b', marginBottom: 0 }}>当前参数不再满足 高质量 &gt; 默认 &gt; 经济；请调整权重或保存为自定义配置。</p>
      )}
    </div>
  )
}

function SlotsEditor(props: { config: PluginConfig; onChange: (next: PluginConfig) => void }): React.ReactElement {
  const update = (lane: LaneId, patch: Partial<PluginConfig['slots'][LaneId]>): void => {
    const next = cloneConfig(props.config)
    next.slots[lane] = { ...next.slots[lane], ...patch }
    props.onChange(next)
  }
  return (
    <div style={sectionStyle}>
      <h3 style={{ marginTop: 0 }}>逻辑模型槽位</h3>
      <p style={{ marginTop: 0, opacity: .7, fontSize: 13 }}>
        实际 provider/model 精确匹配；effort 列表用逗号分隔。保存后下一次委派会重新解析能力。
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 12 }}>
        {LANE_IDS.map(lane => {
          const slot = props.config.slots[lane]
          return (
            <div key={lane} style={{ border: '1px solid color-mix(in srgb, currentColor 20%, transparent)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong>{LANE_LABELS[lane]}</strong>
                <span style={{ fontSize: 12, opacity: .7 }}>{slot.resolutionStatus}</span>
              </div>
              <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>别名</label>
              <input style={fieldStyle()} value={slot.alias} onChange={event => update(lane, { alias: event.target.value })} />
              <label style={{ display: 'block', fontSize: 12, margin: '8px 0 4px' }}>Provider ID</label>
              <input style={fieldStyle()} value={slot.provider} onChange={event => update(lane, { provider: event.target.value })} />
              <label style={{ display: 'block', fontSize: 12, margin: '8px 0 4px' }}>Model ID</label>
              <input style={fieldStyle()} value={slot.model} onChange={event => update(lane, { model: event.target.value })} />
              <label style={{ display: 'block', fontSize: 12, margin: '8px 0 4px' }}>Efforts（逗号分隔）</label>
              <input
                style={fieldStyle()}
                value={slot.efforts.join(', ')}
                onChange={event => update(lane, {
                  efforts: event.target.value.split(',').map(item => item.trim()).filter(Boolean),
                })}
              />
              <label style={{ display: 'block', fontSize: 12, margin: '8px 0 4px' }}>默认 Effort</label>
              <input style={fieldStyle()} value={slot.defaultEffort} onChange={event => update(lane, { defaultEffort: event.target.value })} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RolesEditor(props: { config: PluginConfig; tier: TierId; onChange: (next: PluginConfig) => void }): React.ReactElement {
  const updateBinding = (role: RoleId, binding: RoleBinding): void => {
    const next = cloneConfig(props.config)
    ;(next.tiers[props.tier].roles as Record<RoleId, RoleBinding>)[role] = binding
    props.onChange(next)
  }
  return (
    <div style={sectionStyle}>
      <h3 style={{ marginTop: 0 }}>{TIER_LABELS[props.tier]}档角色绑定</h3>
      <p style={{ marginTop: 0, opacity: .7, fontSize: 13 }}>
        policy 从逻辑槽位选路；fixed 固定到精确路由；inherit 继承父会话 route。所有模式仍须通过 Host 许可与实时能力校验。
      </p>
      <div style={{ display: 'grid', gap: 10 }}>
        {ROLE_IDS.map(role => {
          const binding = props.config.tiers[props.tier].roles[role]
          return (
            <div key={role} style={{ display: 'grid', gridTemplateColumns: '130px 120px minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
              <strong style={{ fontSize: 14 }}>{ROLE_LABELS[role]}</strong>
              <select
                aria-label={`${role} binding mode`}
                style={fieldStyle()}
                value={binding.mode}
                onChange={event => {
                  const mode = event.target.value as RoleBinding['mode']
                  if (mode === 'inherit') updateBinding(role, { mode: 'inherit' })
                  else if (mode === 'fixed') {
                    const slot = props.config.slots.flash
                    updateBinding(role, {
                      mode: 'fixed',
                      route: { provider: slot.provider, model: slot.model, reasoningEffort: slot.defaultEffort },
                    })
                  } else updateBinding(role, { mode: 'policy', lane: 'flash' })
                }}
              >
                <option value="policy">policy</option>
                <option value="fixed">fixed</option>
                <option value="inherit">inherit</option>
              </select>
              {binding.mode === 'policy' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: 8 }}>
                  <select
                    aria-label={`${role} lane`}
                    style={fieldStyle()}
                    value={binding.lane}
                    onChange={event => updateBinding(role, {
                      ...binding,
                      lane: event.target.value as LaneId,
                    })}
                  >
                    <option value="codex">Codex</option>
                    <option value="flash">DeepSeek flash</option>
                  </select>
                  <input
                    aria-label={`${role} effort override`}
                    style={fieldStyle()}
                    placeholder="按档位默认 effort；可在此覆盖"
                    value={binding.effort ?? ''}
                    onChange={event => updateBinding(role, {
                      ...binding,
                      ...event.target.value.trim() === '' ? { effort: undefined } : { effort: event.target.value.trim() },
                    })}
                  />
                </div>
              ) : binding.mode === 'fixed' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: 8 }}>
                  <input aria-label={`${role} fixed provider`} style={fieldStyle()} value={binding.route.provider}
                    onChange={event => updateBinding(role, { ...binding, route: { ...binding.route, provider: event.target.value } })} />
                  <input aria-label={`${role} fixed model`} style={fieldStyle()} value={binding.route.model}
                    onChange={event => updateBinding(role, { ...binding, route: { ...binding.route, model: event.target.value } })} />
                  <input aria-label={`${role} fixed effort`} style={fieldStyle()} value={binding.route.reasoningEffort}
                    onChange={event => updateBinding(role, { ...binding, route: { ...binding.route, reasoningEffort: event.target.value } })} />
                </div>
              ) : <span style={{ opacity: .7, fontSize: 13 }}>使用父会话当前精确 route</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function BudgetEditor(props: { config: PluginConfig; onChange: (next: PluginConfig) => void }): React.ReactElement {
  return (
    <div style={sectionStyle}>
      <h3 style={{ marginTop: 0 }}>预算、并发与执行</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 12 }}>
        <label style={{ fontSize: 13 }}>
          单根任务预算 AU
          <input
            type="number"
            min={1}
            style={{ ...fieldStyle(), marginTop: 4 }}
            value={props.config.budget.rootBudgetAU}
            onChange={event => {
              const next = cloneConfig(props.config)
              next.budget.rootBudgetAU = num(event.target.value, next.budget.rootBudgetAU)
              props.onChange(next)
            }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          默认档
          <select
            style={{ ...fieldStyle(), marginTop: 4 }}
            value={props.config.defaultTier}
            onChange={event => {
              const next = cloneConfig(props.config)
              next.defaultTier = event.target.value as TierId
              props.onChange(next)
            }}
          >
            {TIER_IDS.map(tier => <option key={tier} value={tier}>{TIER_LABELS[tier]}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 13 }}>
          Subagent backend
          <input
            style={{ ...fieldStyle(), marginTop: 4 }}
            value={props.config.delegation.provider}
            onChange={event => {
              const next = cloneConfig(props.config)
              next.delegation.provider = event.target.value
              props.onChange(next)
            }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          最大委派深度
          <input
            type="number"
            min={0}
            max={8}
            style={{ ...fieldStyle(), marginTop: 4 }}
            value={props.config.delegation.maxDepth}
            onChange={event => {
              const next = cloneConfig(props.config)
              next.delegation.maxDepth = Math.max(0, Math.min(8, Math.round(num(event.target.value, next.delegation.maxDepth))))
              props.onChange(next)
            }}
          />
        </label>
      </div>
      <p style={{ margin: '12px 0 0', opacity: .7, fontSize: 13 }}>
        并发上限由各档固定为 4 / 3 / 2，并在根任务内原子预约。AU 预约只约束受管理调用树；外部 CLI 或未接入入口的消耗不在此硬预算内。
      </p>
    </div>
  )
}

/** Settings section body. */
function RouterSettings(props: { form: ConfigForm<PluginConfig> }): React.ReactElement {
  const snapshot = useFormSnapshot(props.form)
  const [draft, setDraft] = React.useState<PluginConfig>(() => cloneConfig(snapshot.value ?? DEFAULT_PLUGIN_CONFIG))
  const [tier, setTier] = React.useState<TierId>(() => cloneConfig(snapshot.value ?? DEFAULT_PLUGIN_CONFIG).defaultTier)
  const [saving, setSaving] = React.useState(false)
  const [message, setMessage] = React.useState<string | undefined>()

  React.useEffect(() => {
    if (snapshot.value !== undefined) setDraft(cloneConfig(snapshot.value))
  }, [snapshot.value])

  const save = async (): Promise<void> => {
    try {
      validateRouterConfig(routerConfigOf(draft))
    } catch (error) {
      setMessage(`未保存：${error instanceof Error ? error.message : String(error)}`)
      return
    }
    setSaving(true)
    setMessage(undefined)
    try {
      const ops = [
        ['defaultTier', draft.defaultTier],
        ['slots', draft.slots],
        ['tiers', draft.tiers],
        ['costModel', draft.costModel],
        ['roleWorkloads', draft.roleWorkloads],
        ['budget', draft.budget],
        ['delegation', draft.delegation],
      ].map(([field, value]) => ({ op: 'set' as const, path: [String(field)], value }))
      const ok = await props.form.mutate(ops, snapshot.revision)
      setMessage(ok ? '已保存；下一次委派将使用新策略。' : '保存被拒绝或发生 revision 冲突，页面已重新读取 Host 配置。')
    } catch (error) {
      setMessage(`保存失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setSaving(false)
    }
  }

  if (snapshot.status === 'loading') {
    return <div style={sectionStyle}>正在读取异构路由配置…</div>
  }
  if (snapshot.status === 'unavailable') {
    return <div style={sectionStyle}>Host 未提供 {NAMESPACE} 设置命名空间。</div>
  }

  return (
    <div>
      <TierCards config={draft} selected={tier} onSelect={setTier} />
      <SlotsEditor config={draft} onChange={setDraft} />
      <RolesEditor config={draft} tier={tier} onChange={setDraft} />
      <BudgetEditor config={draft} onChange={setDraft} />
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        padding: '10px 0 16px',
      }}>
        <button style={{ ...buttonStyle, opacity: saving || !snapshot.writable ? .55 : 1 }} disabled={saving || !snapshot.writable} onClick={() => void save()}>
          {saving ? '保存中…' : '保存配置'}
        </button>
        <span style={{ fontSize: 13, opacity: .75 }}>
          {snapshot.writable ? `revision ${String(snapshot.revision ?? '—')}` : 'Host 文档只读'}
        </span>
        {message !== undefined && <span style={{ fontSize: 13 }}>{message}</span>}
      </div>
    </div>
  )
}

/** Client module exports expected by the DSH module loader. */
export const name = 'hetero-model-router-client'
export const inject = ['slots', 'configForms']

export function apply(ctx: unknown): void {
  const client = ctx as ClientContext
  const form = client.configForms.get<PluginConfig>(NAMESPACE)
  const component = (): React.ReactElement => <RouterSettings form={form} />
  client.slots.inject('settings.section', () => client.slots.register({
    name: 'settings.section',
    id: NAMESPACE,
    order: 40,
    label: () => '异构模型路由',
  }, component))
}

export { RouterSettings }
