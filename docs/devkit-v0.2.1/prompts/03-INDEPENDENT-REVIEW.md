# 独立工程审查提示词

版本：0.2.1，2026-12-01。以下全文可直接交给独立 reviewer。当前开发包包含设计与离线参考；生产实现和实际联合验收状态由受审仓库及证据决定。本文的验收要求为 D，实际执行结果标为 V。

**开发执行约束：**本工程位于 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。独立审查者使用 `dsh-opencode-go/deepseek-v4.1-flash / high`；主模型为同模型 `max`，有限检索/执行可由主模型另派 `low`。你自身不继续委派，跨模块决策交回主模型。按 [v0.2.1 补丁](../PATCH-v0.2.1.md) 使用 pnpm、Angular commitlint 与汉字 message 规则；本文的产品模型条目用于受审产品行为。

## 审查目标和材料

你负责独立评估 dsh-hetero-model-router 的受审版本。验证它是否准确实现用户要求、保持真实 Host 契约，并如实描述模型路由、兼容、预算与测试范围。先取得基线 commit、待审 commit/diff、实际环境、授权的验证范围和测试产物。

完整阅读：

- ../docs/DSH-Heterogeneous-Team-Engineering-Plan.md，重点第 5–9、11–14 节及 A01–A22。
- ../docs/DSH-Heterogeneous-Team-Agent-Handoff.md。
- ../docs/DSH-Team-Plugin-Compatibility-Addendum.md，重点第 3–5、7、9 节。
- ../evidence/source-lock.json。
- 当前实现涉及的固定源文件、类型、注册点、调用点和本地依赖解析结果。
- ../offline-template/ 作为纯逻辑参考；它的合成 fixture 只支撑离线行为。

0.2 兼容补充优先于 0.1 冲突条目。受审实现应采用共享 Host router，加独立、Team Presets、Agency adapter；当前阶段可以只完成其中部分，但状态、覆盖与发布主张必须一致。

你独立阅读代码、diff 和原始输出。实现者的总结作为线索；每条重要结论绑定源码或重现证据。默认保持实现源码只读，可以写审查报告和必要复现记录；修复交回对应 owner。

## 证据等级与结论方式

F：固定源码事实，注明 repository@commit、path、symbol。D：新增接口、默认值、先验、策略或产品承诺。V：实际环境下运行所得，注明版本、命令、退出码、时间和产物。

测试状态使用“通过 / 失败 / 未测 / 不适用”，不适用必须有范围依据。分别记录静态检查、编译、离线 fixture、模拟集成、真实模型、干净安装及平台验证。发现缺失证据时标明未测，并解释它阻塞哪一项发布声明。

问题严重性按影响判定：

| 级别 | 判断标准 |
|---|---|
| 阻断 | 越过明确权限、破坏持久数据、不可恢复副作用、实际错误选模、关键预算/恢复失真，或发布主张缺少必要证据 |
| 高 | 可复现的错误行为、竞态、重复消耗、资源泄漏、跨会话污染、常驻复用错误、核心 UI 与真实状态不一致 |
| 中 | 有边界的功能缺陷、诊断误导、迁移遗漏、特定支持环境失败 |
| 低 | 可维护性或文档缺陷；不以纯风格偏好增加阻断项 |

每条 finding 必须包含：问题、最小触发条件、真实影响、准确定位、证据、建议修复边界及回归验证。对推测标注假设，优先构造可证伪反例。

## 1. 源码与状态诚实性

检查源码锁中的 commit、实际 package/lockfile 和编译导入。核对官方与本项目 API 的归属，重点防止把 team_delegate、team_routes、team/*、共享 resolver、绑定 schema 写成 Host 现成接口。

核对 README、UI、示例、配置和报告中的状态：

- 合成 capabilities 明确 fixture-only。
- openai-codex/gpt-6.1-sol 与 dsh-opencode-go/deepseek-v4.1-flash 是初始候选，账号和 effort 可用性有 runtime 证据。
- DeepSeek flash 别名与精确 modelId 分开；对外 provider 为 dsh-opencode-go。
- manifest 通过与实际加载/请求/恢复分别表述。
- 原生启动确认与任务完成分别表述。
- 只通过参数桥时标为参数建议，预算执行与请求覆盖依实际实现声明。

## 2. 模型路由与 Host 权限

追踪从用户设置、策略决策到首次真实请求的完整路径。检验精确 provider+model、逐模型 effort、实际 backend 能力、模态/容量、用户绑定来源、Host route policy。

必须检查 Host 选模服务关闭/未挂载、空 allowedRoutes、错误配置、目标 route 缺失、effort 不支持、目录过期和 adapter 替换。关闭/未挂载时动态显式选模只允许父级精确 route；不能把 undefined 当成无限授权。

捕获能力、建立预约、启动前复读之间存在异步窗口：分别变更 Host policy、插件 revision、backend owner 和 abort signal，检查失败后的预约和诊断。route/effort 变更要有显式原因；未知目标应在请求前拒绝。

核查同一 openai-codex provider 只有一个 owner，执行 backend spawn/fork 与 LLM provider 各自正确。新选择不扩大 sandbox、工具和审批权限。

## 3. Team Presets 接缝

沿 registerMemberTool 追到 route 读取、router、routeRefusal、members.prepare、startActivation、installMemberScopes。独立验证：

1. 最终 route 在 snapshot 写入前确定。
2. decision、snapshot、configuredRoute、首个 request/header.config 精确一致。
3. 冷恢复沿用冻结 route，persona、工具权限、Skills 与成员身份继续一致。
4. fixed/inherit/policy 的旧值迁移准确；空 provider/model 保留继承语义。
5. 并发 Session 共用 Team 定义时，没有逐任务全局改 route 的互相污染。
6. Captain 保留 Session 选择；单成员根入口有单独路径与测试。
7. spawn_team_member 仍通过现有 scope/guard；新增工具可见性与深度经过明确控制。

检查是否依赖未经证明的 agent/created listener 顺序或底层 provider 预改路由。存在受限兼容路径时要求明确 opt-in、固定版本、恢复策略和覆盖说明。

## 4. Agency 接缝

核对工具真实 schema：summon_expert、summon_experts、summon_expert_team；reasoning_effort 使用正确命名，member_models 的 expert 对应真实 slug。

分别测试单专家、批量默认与覆盖、新建团队、已有 native 成员复用。native 复用先检查 continuable 与运行态，running 成员应被明确拒绝；可复用成员确认 retained route，检查 UI 与日志没有误报换模。

单独检查 effort 的属性存在性：Agency 条件 spread 省略 reasoningEffort 时，core 在 routeChanged 才删除父 effort；同 route 省略可能继承。官方工具显式 reasoningEffort: undefined 的清除路径与属性完全缺失分别测试。对“同 route 省略 / 变更 route 省略 / 显式 effort / 官方显式 undefined”建立断言，policy 模式要求完整合法的三字段。禁止把某个工具的默认行为泛化为所有 startActivation 路径。

wrapper 必须经正式 Host 工具管道，保留当前 scope、可见性、guard、输入日志、取消、回执。尝试调用当前 scope 中隐藏或已拒绝的原工具，应正确拒绝；直接 execute 绕过路径为阻断问题。

检查原工具直接调用入口与 wrapper 是否共用准入和账本。检查 teamId/expertSlug/revision 映射和启用/冲突状态。新建模型字段不得悄悄塞入不消费它的 strict Team schema。

原生启动池最多 4 不能替代活跃成员上限。检查一个启动回执已返回、成员仍工作时再次召唤的行为。仅用 Promise 池证明 4/3/2 为证据不足。

## 5. 原子并发、预算和计量

并发槽位与 AU 分别追踪。针对双创建竞争同一最后槽位、批量整队预约、部分启动失败、取消 racing completion、resume 与重复消息给出反例。

检验 starting、实际工作的 resident、stopping 与复用成员的计数，确认终态后释放；维护性元数据恢复单独处理。Host 自身容量和较低产品上限同时生效。

AU 校验清单：

- costModelVersion 初值 au-v1-prior-2026-12-01；输出与账本保存实际系数快照。
- 冻结参考配置 Flash/low 与 U=(I+0.1R+W+4O)/1000；改槽位保留该版本参考身份。
- B 为路由前参考工作量估计，k 为相对参考的 U 膨胀先验。B=100 的 614/291.25/136 是比较示例。
- 规划 AU 与实测 AU 量纲一致，当前先验显示未校准。真实 workload 与先验示例分别记录。
- 归一化 I/R/W 互斥；reasoning 已在 O 中时只用于分解。实测不再次乘 effort。
- 流式与最终 usage 按同一 attempt 合并；重试独立计量，原始 usage 可追溯。
- 缓存/usage/归因缺失保留 unknown、knownSubtotal、完整率；无证据的零值为错误。
- 消费排序只对同 workload 与同系数下规划结果成立；改型/改权重后重新检查。
- 请求数、成员数、工作量比、token 比、AU 比以及实际套餐额度分开显示。

审查预算承诺层级：委派级、step 级、请求级、provider 套餐级各有实际覆盖。agent/pre-step 单独无法覆盖同 step retry 与辅助 LLM 请求。llm/stream 观测或准入保留只读契约。在途请求尾部消耗、未知 usage 和范围外调用明确显示。

预算耗尽后已领取工作保持 blocked 与续办能力；保守预约避免未知消耗被自动清零。完成结果、通过验收、消耗结算与资源释放是独立事实。

## 6. 根会话、配置、UI 和恢复

验证首次选本项目 preset、预建空白 standard→economy、空白 quality→economy、已被用户显式选模、恢复会话、单成员根角色等路径。以实际首请求验证。

用户显式选择 > 已持久化恢复选择 > 插件新会话默认 > Host 默认。来源不明时保留当前选择。首次 turn 后通过 session policy 切档；已准备 step 保留捕获值，后续准备 step 使用新选择。

单会话动作核对所有权、能力、图像接纳串行语义；检查是否误调用保存 profile 全局默认的动作。全局默认必须是单独明确动作。

设置保存使用官方持久化与 revision，模型/effort/tier 原子更新，Host allowlist owner 独立读取与保存。并发编辑、provider 卸载、目录过期、字段错误、恢复默认和脱敏导出均显示真实状态。

重启先恢复账本再对账 runtime；状态不明保留 unknown。写入任务保留 diff、命令和检查点，自动恢复不重复执行已发生副作用。卸载/reload 释放本 owner 的工具、监听器和页面注册。

## 7. 验证安排

先运行与实际改动有关的静态/编译/纯函数检查，再针对具体风险运行 integration 或故障注入。已有结果可复用时核对 commit 和环境。未满足在线授权、模型或平台条件时，将该项标记未测并说明最小执行条件，继续其余可做检查。

固定任务包对照保持三档相同验收门槛，报告完成率、未完成、返工、时间、AU、unknown 比例、模型/版本/样本量。经济档预算耗尽仍计入未完成。模型性能结论应有实际样本支持。

## 最终审查输出格式

~~~text
审查对象：baseline / commit / diff 范围
总体状态：可接受本次阶段交付 / 需要修复 / 证据不足
适用范围：已覆盖入口、环境与产品层级

发现：
- [严重性] 简短标题
  定位：
  触发条件：
  影响：
  F/D/V 证据：
  建议修复边界：
  回归验证：

验证：
- 项目 | 通过/失败/未测/不适用 | 环境/命令/退出码 | 产物

兼容：
- 独立 / Team Presets / Agency / 双插件
  创建、复用、取消、恢复、预算与计账覆盖分别记录

仍待验证：
- 具体缺口、阻塞的发布声明、最小后续动作

最终建议：
- 本轮可合并内容、必须修复项、下一阶段门槛
~~~

没有发现已证实的问题时，说明已检查范围与残余未知。最终判断以可定位的行为、反例和实测证据支持。
