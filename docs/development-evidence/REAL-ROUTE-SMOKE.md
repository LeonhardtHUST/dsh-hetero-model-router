# Real route / tool / child smoke

状态：**passed for DeepSeek flash economy route; Codex not-run**

日期：2026-12-01（Asia/Shanghai）

环境：DSH `0.2.2-rc.5`，隔离 web profile `hetero-router-test`，
Agency 未安装；`dsh-opencode-go@0.4.9` + 真实账号 quota `46% / 21%`。

## 1. 根模型首请求

Session：`session-b44af7a8-b868-45ff-aa42-d2fd56ef7a31`

会话使用 `hetero-economy` preset。Session log 中的 durable 事件：

```json
{"type":"model/selection","data":{"provider":"dsh-opencode-go","model":"deepseek-v4.1-flash","reasoningEffort":"low"}}
{"type":"request/header","data":{"reason":"initial","config":{"provider":"dsh-opencode-go","model":"deepseek-v4.1-flash","reasoningEffort":"low","maxTokens":65536}}}
```

证明：

- 根模型不是通过 persona 文本模拟；
- `agent.model.select()` 写入的 exact route 与首个 `request/header` 一致；
- 实际 provider/model/effort = `dsh-opencode-go / deepseek-v4.1-flash / low`；
- UI 同时显示 `DeepSeek V4.1 Flash 1017`、`Low`。

## 2. team_routes 真实工具调用

同一个 Session 的 model response 产生：

```json
{"type":"tool/call","data":{"callId":"call_1ab5144062524e3e86d22cfa","name":"team_routes","arguments":"{\"tier\":\"economy\",\"role\":\"builder\"}"}}
```

工具结果：

```json
{"type":"tool/result","data":{"message":{"content":[{"type":"text","text":"economy: dsh-opencode-go/deepseek-v4.1-flash/low"}],"isError":false},"meta":{"kind":"route-detail"}}}
```

证明 `team_routes` 已注册、schema 可被模型调用、Host parent-only 策略下同一精确 route 被允许。

## 3. team_delegate 真实 child

父 Session 调用：

```json
{"name":"team_delegate","arguments":"{\"role\":\"builder\",\"name\":\"smoke-child\",\"description\":\"child-route-smoke\",\"task\":\"只回复 CHILD_OK，不要调用任何工具\"}"}
```

工具回执：

```json
{"type":"tool/result","data":{"message":{"content":[{"type":"text","text":"started smoke-child on dsh-opencode-go/deepseek-v4.1-flash/low"}],"isError":false},"meta":{"kind":"activation","name":"smoke-child"}}}
```

Child Session：`e1267e23-d1f5-430f-9ffe-8fcf8c1d7f2a`

```json
{"seq":0,"type":"agent-preset/selected","data":{"agentPreset":"hetero-worker"}}
{"seq":13,"type":"request/header","reason":"initial","config":{"provider":"dsh-opencode-go","model":"deepseek-v4.1-flash","reasoningEffort":"low","maxTokens":65536}}
{"seq":16,"type":"assistant/message","usage":{"inputTokens":5318,"outputTokens":5,"totalTokens":5323},"content":[{"type":"text","text":"CHILD_OK"}]}
```

父 Session 收到 managed completion notice，并产出：

```text
子代理 smoke-child 已完成，结束消息：CHILD_OK
```

证明：native `startActivation`、worker preset、完整 agentOptions、depth cap、completion notice 都实际跑通。

## 4. Ledger

`~/.dsh/dsh-hetero-model-router/ledger.json` 的 root `session-b44af7a8...`：

| 字段 | 值 |
|---|---:|
| managed `predictedAU` | 20 |
| managed `observedAU` | 5.338 |
| managed `unknownAU` | 14.662 |
| managed status | `usage_unknown` |
| `observedSpentAU` | 11.7208 |
| `activeChildren` | 0 |

Managed child usage 来自 child `assistant/message.usage`；DSH 归一化 usage 没带 cache categories，因此 conservative unknown 被保留，没有把未知补成 0。

## 5. 失败诊断

另一个真实调用 `team_routes(tier=economy, role=architect)` 返回：

```text
economy/architect: TEAM_MODEL_UNRESOLVED: exact model “openai-codex/gpt-6.1-sol” is unavailable or unresolved
```

证明没有静默 fallback 到 Flash；Codex 真实请求仍未执行，因为 smoke profile 未安装 Codex provider。

## 6. 仍未验证

- Codex `gpt-6.1-sol` 首请求。
- Host allowlist 明确允许/拒绝 Codex 的对照。
- Agency `team_agency` 的 nested call。
- Team Presets 0.3.6 打补丁后的联合运行。
- 目标 DSH `0.2.3-alpha.3` 的 runtime smoke（类型检查已通过）。
