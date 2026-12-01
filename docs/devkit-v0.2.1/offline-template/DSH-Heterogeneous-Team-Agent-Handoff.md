# DSH 异构团队预设：开发 agent 交接书

## 工作目标

实现 `dsh-hetero-team-preset`，为 DeepSeek Harness 增加高质量、默认、经济三档异构团队预设，默认使用 OpenAI Codex 与 `dsh-opencode-go` 提供的 DeepSeek flash。完成真实模型修改设置页、便捷角色路由和可校准抽象消耗估计。

完整决策、32 项源码入口、工作包及 22 项验收位于随附 `DSH-Heterogeneous-Team-Engineering-Plan.md`。`source-lock.json` 保存固定提交和所读文件哈希。离线模板已经验证纯逻辑，生产 DSH 适配尚待实施。

## 已固定的基线

- DSH：`0.2.3-alpha.3`，commit `841f76d3c51966375ebed9b25512ebce4ac02079`。
- dsh-opencode-go：`0.5.3`，commit `9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798`。
- pi：`v1.3.0`，commit `71023aec1546d6d677a65669c5665c0927ce0dd0`。
- Codex 候选：`openai-codex/gpt-6.1-sol`。其他 Codex 型号从安装环境解析后绑定。
- Flash 候选：`dsh-opencode-go/deepseek-v4.1-flash`。用户别名 `DeepSeek flash` 与 wire ID 分开保存。
- 所有 route/effort 在实际安装环境中用 runtime 重新校验。

## 开发顺序

1. 建立 `goal.md`、`todo.md`、`AGENTS.md`、`CREDITS.md` 和 `docs/SOURCE-LOCK.md`。核对本地版本、provider owner、capabilities，集中记录差异。
2. 完成最小 root/child spike：真实主请求和一个原生 spawn child 都记录正确 provider/model/effort。优先解决根模型初始化与 Host allowlist。
3. 实现独立纯策略、版本化配置、`team_delegate`、`team_routes` 和 worker composition。
4. 并行完成真实设置页；模型、effort、tier 保存使用官方 ConfigForm/revision。
5. 完成 session policy、全树账本、预算准入、取消/失败/重启恢复。
6. 以固定任务包校准，输出质量与成本对照、安装验证和回滚文档。

使用 Node/TypeScript、公共 DSH 包和固定 lockfile。按文件所有权并行；交叠文件串行集成。独立 reviewer 负责生命周期、权限和最终验证。

## 关键契约

- 子代理后端选 `spawn`；LLM provider 在 child 的 `agentOptions` 中选择。
- 自定义工具经正常 tool pipeline 注册，调用公共 `ctx.subagents.startActivation`。
- 启动前主动执行 Host 精确 route allowlist；关闭/未挂载时仅允许父路由。不能假设 startActivation 会代做此检查。
- 先使用 `resolveModelInfo` 与 `resolveCallConfig` 校验，随后复读 Host policy、配置 revision、backend 身份和取消状态。
- 三档派发传完整 provider/model/reasoningEffort。未知 effort 显式失败。
- Preset schema 使用真实 plugins 列表。Lead 与 worker composition 分离；v1 worker 默认无进一步委派能力。
- 首轮开始后 preset 组合锁定；运行中切档走本项目 session policy。
- 根模型初始化覆盖首次创建与预建空白会话后来选 preset；持久记录插件默认来源，用户显式选择优先。
- 普通 session.selectModel 会保存 profile 全局默认。本项目单会话动作须保持会话所有权、能力与图像接纳一致性，同时只修改该会话的模型选择。
- model.select 记录之后才开始准备的 step 使用新选择；已经准备/执行的 step 保持捕获值。
- 每个 route 只消费一个 provider owner，登录/密钥由既有 provider 管理。

## 三档初值

| 项目 | 高质量 | 默认 | 经济 |
|---|---|---|---|
| 主执行 | Codex | Codex | Flash |
| 基础工作量目标 C:F | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| 最大活跃 child | 4 | 3 | 2 |
| 每 100 基础单位的规划 AU | 614 | 291.25 | 136 |

`costModelVersion=au-v1-prior-2026-12-01`。模型权重 C=4、F=1；这些数字是设计先验。一个基础工作量单位 B 对应固定参考 Flash/low 配置下的一个 U，U=(未缓存输入+0.1缓存读+缓存写+4总输出)/1000。k 是模型/effort 相对固定参考配置的 U 膨胀先验。

工作量比、调用次数比、AU 比分别展示。全树实测含主执行、复核、重试、可归因 compaction。已含于 output 的 reasoning 只分解展示；执行后 AU 直接用实际 token，不再次乘 effort。缺失 usage/缓存数据保存 unknown。

## 最容易遗漏的验收

- Host policy 更新与角色配置更新相互独立；启动前均复读。
- 空白 standard→economy、quality→economy，以及用户已显式选过模型的三种路径。
- 同 step retry 和辅助模型请求的计量；单 pre-step gate 仅控制新 step。
- 预算拒绝后的 blocked 工作仍可续办；已领取消息不等于任务完成。
- 原子预约避免并行超订；流式和最终 usage 按 attempt 去重；未知消耗保持未知。
- 取消/断线/重启后保留检查点，写任务升级不从头重放。
- 所有三档使用同一交付验收标准；经济档的未完成任务计入失败/未完成率。
- 新增 fork/workflow/外部工具时重新检查预算覆盖图。

## 交付要求

每个源码事实标注固定文件与提交；每个新接口明确属于本项目。提交可安装 bundle、源码/lockfile、设置页、测试证据、兼容矩阵、AU/质量报告、README 与 CREDITS。上线可用性由真实运行证据确认，离线合成目录只用于验证纯逻辑。

