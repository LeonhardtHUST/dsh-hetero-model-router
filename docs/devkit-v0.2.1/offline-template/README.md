# DSH 异构团队：离线参考模板

这份模板演示三档配置、确定性角色路由、Host 许可校验和抽象消耗计算。它使用 Node.js 内置模块，提供可运行的策略参考；DSH 插件注册、设置页、子代理执行与持久化仍需按工程任务书实现。

## 运行

在本目录执行，建议使用 Node.js 22 或更新版本：

```sh
node demo.mjs
node --test policy.test.mjs
```

运行仅读取本目录 JSON 并进行内存计算，无模型调用、网络请求或 DSH 配置修改。`capabilities.synthetic.json` 是明确标注的合成 fixture；其中 `available: true` 仅服务于离线演示。用户账号中的可用模型、effort 和 Host 许可必须在集成时实时核验。

## 预设与模型绑定

`presets.example.json` 默认选择 `default`。Codex 绑定 `openai-codex/gpt-6.1-sol`；Flash 候选绑定 `dsh-opencode-go/deepseek-v4.1-flash`。`DeepSeek flash` 保留为用户可读名称；请求使用精确的 provider/model 字符串。两项绑定均标记 `requires-runtime-validation`。

| 配置 | 高质量 | 默认 | 经济 |
|---|---|---|---|
| 主模型 | Codex | Codex | Flash |
| 基础工作量软目标 C:F | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| 最大活动子代理 | 4 | 3 | 2 |
| scout / builder / architect / reviewer | F / C / C / C | F / F / C / C | F / F / C / F |
| 假设 B=100 时的规划 AU | 614 | 291.25 | 136 |

经济档高风险 `reviewer` 升级至 Codex / medium，并返回明确的 escalation 说明。主模型、升级与重试消耗都应进入生产版总账。表中份额是工作量软目标；本模板按角色选择模型，生产版仍需统计偏差和管理预算。

## 规划 AU 与执行后 AU

所有系数都是**可编辑、待校准的工程假设**。API 价格、订阅额度换算和模型性能需要各自的证据。

成本模型版本为 `au-v1-prior-2026-12-01`。固定参考配置是 `dsh-opencode-go/deepseek-v4.1-flash`、`low`；定义 `U = (I + 0.1R + W + 4O) / 1000`，其中普通输入 I、缓存读取 R、缓存写入 W 采用互斥口径，O 为已含 reasoning 的输出。U 表示该参考配置下每千加权 token 的基础工作单位。即便用户修改 Codex/Flash 槽位，参考配置仍在该 `costModelVersion` 内冻结；改变参考口径需要新版本。

规划公式为 `AU_plan = B × Σ(s × w × k)`：B 是以固定参考 U 计量的计划工作量；s 为模型工作量份额；w 为模型权重；k 为某模型/effort 组合相对此参考配置的 U 膨胀比。JSON 为兼容可读命名，将 k 保存在 `effortWeights[lane][effort]`。目前 w 和 k 均为未校准先验：w 为 C=4、F=1；k 为 C xhigh=2、high=1.5、medium=1.15，F max=1.8、high=1.25、low=1。

演示假设 B=100 覆盖预先计划的完整任务树，额外重试、临时升级另记增量。此数值没有声称任何真实任务的工作量或在线测量。`estimatePresets()` 输出 `unit: "AU"`、`kind: "planned"`、`status: "prior-unvalidated"`，并保存版本和实际参数快照；排序变化返回 `ESTIMATE_ORDER_CHANGED`。参考计划满足高质量 > 默认 > 经济，真实消耗排序需实测。两种 AU 的量纲已定义；校准未知时，reservation 只是先验预算估计，不能保证绝对封顶。

执行后指标使用 `AU = w × (input + 0.1 × cacheRead + cacheWrite + 4 × output) / 1000`，同样属于人为定义的抽象单位。`measureUsageAU()` 要求 input 为互斥口径：普通输入、cache read、cache write 各计一次。调用方只有完成适配器口径归一化后才能设置 `inputTokenSemantics: "exclusive"`；DeepSeek 原始含缓存输入须先校正。

`measureUsageAU(usage, modelWeight, { costModelVersion })` 输出 `kind: "observed-weighted"`，保留成本版本、实际传入的 `modelWeight` 和实际 token 权重快照；省略第三参数时采用上述先验版本。版本标签与参数同时保存，确保参数修改可被追溯。示例 usage 也是人工样本，`observed-weighted` 表示按所提供计数加权的计算类型。

reasoning 已包含在 output 中，执行后 AU 直接使用 output；`reasoningTokens`、`reasoningEffort`、`totalTokens` 均不会再次计费。缺失字段保留在 `unknownComponents`，结果提供 `knownSubtotal`、`completeness: false` 和 `totalAU: null`。只有适配器明确证明无缓存时，调用方才能提供显式的 `0`。因取消、错误而缺失的 usage 同样属于未知消耗。

## 未来 DSH adapter 的衔接点

`resolveRoute()` 输出 `agentOptions: { provider, model, reasoningEffort }`，供 adapter 构造已核验的 DSH 子代理请求。输入包括配置、角色、risk、能力快照、父 route 和 Host 选模设置。Host 设置缺失或关闭时，只允许父 route；启用时校验精确 allowlist，空列表、重复条目和格式错误会被拒绝。模型缺失或 effort 不受支持会明确失败，函数没有自动 fallback。

所有输出均带 `requiresRuntimeRevalidation: true`。实际 dispatch 必须再次读取 Host 权限和逐模型 capability，并复用 DSH 官方选模/委派控制；离线返回值本身不授予权限。`maxActiveChildren` 只输出策略值，生产版调度器负责原子执行并发限制。设置保存、撤销、能力刷新、取消、会话恢复和安全边界按任务书验收。

## 文件

| 文件 | 用途 |
|---|---|
| `presets.example.json` | 用户可编辑三档配置与假设权重 |
| `capabilities.synthetic.json` | 离线合成能力样本，禁止当作线上事实 |
| `policy.mjs` | 纯策略、校验与 AU 计算 |
| `demo.mjs` | 成功路由、Host 拒绝、升级和未知消耗演示 |
| `policy.test.mjs` | 精确授权边界、逐模型 effort、未知值与计算校验 |

源码 commit、真实接口与产品交付验收以随包工程任务书和来源清单为准。集成时用运行时目录替换合成输入，并保留所有失败与未知状态。

## 工程交接资料

- [完整工程任务书](DSH-Heterogeneous-Team-Engineering-Plan.md)
- [开发 agent 交接书](DSH-Heterogeneous-Team-Agent-Handoff.md)
- [固定源码与文件哈希](source-lock.json)
- [本次验证记录](VALIDATION.md)
