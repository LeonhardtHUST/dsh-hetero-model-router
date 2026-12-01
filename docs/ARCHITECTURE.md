# Architecture

## 组件

```text
settings.section (React client)
        │ configForms revision writes
        ▼
Config schema (Schemastery volatile fields)
        │
        ▼
Pure policy (src/policy.ts)
  ├─ tier / role binding
  ├─ capability + Host allowlist checks
  ├─ planned/observed AU
  └─ Agency member_models bridge
        │
        ▼
Host adapter (src/host)
  ├─ capability resolution (ctx.llm)
  ├─ live direction preflight
  ├─ presets (ctx.agentPresets)
  ├─ session policy / root model (projections + agent.model.select)
  ├─ team_delegate (ctx.subagents.startActivation)
  ├─ team_routes / team_tier (ctx.tools)
  └─ DispatchMonitor (session/event + subagent/end)
        │
        ▼
BudgetLedger (src/ledger.ts)
  atomic in-process queue + atomic JSON rename
```

## team_delegate 顺序

1. 取得父 Agent、Session tier、完整 detached config。
2. `ctx.llm.resolveModelInfo()` 建立能力快照。
3. 读取官方 `subagentModelSelectionPolicy` 投影；无 allowlist 时只允许父会话精确 provider/model。
4. `resolveRoute()` 计算角色 route；没有 capability fallback。
5. `ctx.llm.resolveCallConfig()` 再次验证 exact route/effort。
6. 用 `(rootTaskId, rootCallId, callId)` 幂等键原子预约并发与 AU。
7. 校验 subagent backend 的 `agentOptions`、`agentPreset`、`depthLimit` 能力。
8. `ctx.subagents.startActivation()` 启动 `spawn` child，传入 worker preset、完整三字段 route、`maxDepth`、`delivery: parent`。
9. `admit` 绑定 activationName/childSessionId，注册 `DispatchMonitor`。
10. 从 child `assistant/message.usage` 记录 attempt；`subagent/end` 结算；缺失 usage 保留 unknown。
11. 启动失败在 dispatch 前 cancel；启动后失败不自动重放写任务。

## 配置归属

| 数据 | 所有者 |
|---|---|
| Team、成员、persona、Skills、成员工具权限 | Team Presets |
| 档位、逻辑槽位、角色绑定、AU 系数、预算 | 本插件 namespace `hetero-model-router` |
| Host 精确 allowlist | DSH 官方 subagent model selection |
| 全局默认模型 | DSH `agent-default-model` |
| Session 根模型选择 | DSH Session/Agent 服务；本插件仅在空白托管 Session 记录默认 |
| Agency 持久 team schema | Agency；本插件只生成运行时 `member_models` 参数 |

## 根模型默认

- 只处理 `header.origin !== 'subagent'` 的根 Session。
- 从 `agent-preset/selected` / `modelSelection` projection 判断当前 preset 与用户选择。
- 若已有 `pending` 或 `lastUsed` selection，不覆盖。
- 若 preset 属于 `hetero-*`，用 `agent.model.select()` 记录 tier 根 route；不调用 `saveSelection`，不修改 profile 全局默认。
- 失败只记录诊断，不伪造首请求。

## Session tier

- `heteroRouterTier` 投影从 preset header 初始化，并在 `agent-preset/selected` 时同步。
- `team_tier` 追加 `hetero-router/tier-selected` 事件。
- 已有 child 使用启动时 route；切档只影响后续 `team_delegate`。
- 已开始 turn 的 preset composition 仍由 DSH 锁定，插件不尝试重写 composition。

## 安全/边界

- 不注册同 ID 的 Codex/Flash provider，不取得凭据所有权。
- 不调用 `.execute()` 绕过原 Agency 工具管道。
- `team_tier` 只允许根 Session。
- 预算/并发只针对本插件受管理入口；未接入入口显示为覆盖不足。
