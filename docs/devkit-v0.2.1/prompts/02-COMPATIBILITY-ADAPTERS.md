# 兼容适配器开发提示词

版本：0.2.1，2026-12-01。全文可交给兼容适配负责人。共享路由服务及下述 adapter 均为 D，当前开发包没有已安装的生产实现。先读 ../docs/DSH-Team-Plugin-Compatibility-Addendum.md、../docs/DSH-Heterogeneous-Team-Engineering-Plan.md、../docs/DSH-Heterogeneous-Team-Agent-Handoff.md 和 ../evidence/source-lock.json。0.2 补充优先于 0.1 冲突条目。

**开发执行约束：**本工程位于 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。适配器实现者使用 `dsh-opencode-go/deepseek-v4.1-flash / high`；主模型为同模型 `max`，有限检索/执行可由主模型另派 `low`。你自身不继续委派，跨模块决策交回主模型。按 [v0.2.1 补丁](../PATCH-v0.2.1.md) 使用 pnpm、Angular commitlint 与汉字 message 规则；本文的产品模型条目用于受审产品行为。

## 任务与支持范围

实现同一共享 router 的三个接入面：独立委派、Team Presets、Agency。默认部署选择一个主团队入口；共享准入、复用治理和账本均通过后，再开放 Team Presets 主持、Agency 顾问的组合。

先建立适配矩阵：DSH 版本、插件版本、manifest 检查、依赖解析、provider owner、可用 scope/services、创建工具、恢复策略、决策覆盖、计账覆盖、控制层级、实际验证证据。所有未联合测试的组合标记 V 待验证。

固定起点为 DSH 841f76d3c51966375ebed9b25512ebce4ac02079、Team Presets b571eb5918a59ffd3536372e6ebb10f759cb60f6、Agency c26c8a760125be0da92c62941f999459733f3689。行号仅作导航，实际 patch 以符号、源码内容和测试为锚点。版本变化时重新读取接缝。

## 共享决策契约：拟议设计 D

由 Host 服务接收以下语义字段，再为每条路径生成具体调用参数。接口名称和字段布局由生产实现冻结，不能把它们当成上游现成 API。

| 输入 | 要求 |
|---|---|
| sourcePlugin / adapterMode | 识别 independent、team-presets、agency 及接入层级 |
| rootTaskId / parent session / scope | 从可信执行上下文取得，保持会话所有权 |
| teamId / roleId / expertSlug | 使用稳定身份与实际团队快照 |
| task summary / required capabilities / risk evidence | 记录任务要求和风险依据；主模型建议单独标明来源 |
| binding mode / requested route / trusted config source | 区分 fixed、inherit、policy；区别 UI 固定绑定与模型临时建议 |
| policy/config revision / backend identity | 使用本轮捕获快照，启动前重新检查 |
| capability snapshot / Host route policy | 精确 provider+model 匹配和逐模型 effort 校验 |
| budget / active slots / abort signal | 在同一 root 所有者中原子预约，取消传播 |

输出完整 provider、model、reasoningEffort、decisionId、理由、policyRevision、能力及成本系数快照、costModelVersion、reservationId 和覆盖状态。inherit 保留已存在的真实父级语义；policy 路径产生经过验证的完整显式 route。fixed 的含义由实际用户绑定定义，能力或授权不满足时给出诊断。

三档参考工作量软目标 70:30、35:65、10:90；C effort xhigh/high/medium，F max/high/low；默认候选为 openai-codex/gpt-6.1-sol 与 dsh-opencode-go/deepseek-v4.1-flash。模型、effort 均需 runtime 校验；逻辑槽位和用户别名独立于真实 wire ID。任何配置变更后重新计算规划 AU 与单调性，实测按真实 usage 记录。

## Adapter 1：独立委派

### F：已核查的上游边界

DSH startActivation 请求支持 agentOptions；普通子代理模型参数与内部字段分别使用 reasoning_effort 和 reasoningEffort。startActivation 本身不会替自定义工具检查 Host 显式选模白名单。Agent Preset 使用实际 plugins 组合，首轮开始后锁定。出处为 Plan S06–S11、Addendum H02。

### D：实施要求

1. 正常注册本项目 team_delegate 与只读 team_routes；使用真实 tool pipeline。
2. 获取真实父 Agent 和 root 身份，校验 Host route policy 与用户绑定，精确解析模型及 effort。
3. 原子取得预算和活跃槽位，复查 revision、backend 身份、Host policy 与 abort。
4. 使用原生 continuable/in-process spawn；传完整 agentOptions 和经过验收的 worker composition。worker 的进一步委派按产品深度策略控制。
5. 将 dispatch、child、activation、reservation 关联，使用原生 completion/cancel；启动回执与最终工作结果分别上报。
6. 对确实可达的其他委派入口建立覆盖图。当前支持范围以该图与测试为准。

保持 model provider 与执行 backend 分层。openai-codex 属于 LLM route；原生外部 subagent-codex 的能力限制单独处理。

## Adapter 2：Team Presets

### F：必须保持的现有语义

- Captain 使用 Session 当前模型；成员有独立 provider/model/reasoningEffort。provider/model 任一为空时继承 Session route；显式 pair 的空 effort 使用模型默认值。类型和解析见 Addendum T03。
- spawn_team_member 接收 member、task、description、fresh/fork context。主模型通过 member target 选择预配置角色；工具 schema 没有显式 route 参数。见 T04。
- application.ts 的 registerMemberTool 在当前第 476 行读取最新 route，第 477 行校验，第 490–511 行保存 snapshot，第 518 行开始 startActivation。
- member-runtime.ts 的 installMemberScopes 在创建/恢复时调用 agent.model.select(record.route)。见 T05。
- 插件使用标记身份的执行 alias 转发到 continuable spawn/fork；架构文档说明该路径无需额外 Agent Teams bundle。见 T06。
- custom 工具策略拒绝 subagent/subagent_fork/workflow/run_code；spawn_teammate 引导至 spawn_team_member。见 T07。

关键固定源码：

- [registerMemberTool](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/application.ts#L407-L548)
- [installMemberScopes](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/member-runtime.ts#L589-L630)

### D：正式 bridge

在读取静态成员 route 后、已有 route 校验与 durable snapshot 写入前调用共享 resolver。优先提供小范围上游扩展；需 fork 时固定基线并隔离改动。resolver 缺失、版本不符、能力不足时按配置明确禁用 policy 模式并报告原因，保留原有 fixed/inherit 语义。

最终 route 进入现有校验、snapshot 和 configuredRoute 回执。路由审计可存在本项目日志并以 child/dispatch 身份关联；扩展上游 snapshot 字段必须包括 schema 迁移与恢复读者。已经创建的成员继续其冻结 route；显式重配置作为独立操作。

为每次创建核对四份证据：共享 router 决定、durable snapshot、configuredRoute、首次实际 request/header.config。恢复后检查 model/selection、persona、工具策略和 Skills。roster 的展示模型只作辅助。

继续使用 spawn_team_member 作为 Team 创建入口。team_routes 只提供查询。若独立 team_delegate 也出现在同一 scope，必须先明确同一成员身份、权限、预算和深度契约及优先级，完成测试再开放。

避免把逐任务策略写回全局 Team Settings；共用同一 Team 的多个 Session 应各自保存决策。当前为空的旧值迁移为 inherit；启用 policy 需要用户明确配置。Team Presets 设置页继续持有成员属性，本项目持有策略绑定。

单成员根会话入口单独测试。Captain 的根 route 通过会话受控动作管理，用户显式选择优先。卡片 badge patch 属于独立可选 UI 功能，模型路由验收不依赖它。

### D：过渡形态

未完成 bridge 前，可用 builder-flash/builder-codex、reviewer-flash/reviewer-codex 固定槽位，或三套静态 Team。展示“固定成员路由；三档比例为提示与统计目标”。完整自动准入的声明等待 V。

## Adapter 3：Agency

### F：1.4.1 真实参数与生命周期

| 工具 | 精确路由参数 |
|---|---|
| summon_expert | provider、model、reasoning_effort |
| summon_experts | 批量默认三字段；每个 experts 项可覆盖 |
| summon_expert_team | 团队默认三字段；member_models 逐成员覆盖 |

member_models 的每项使用 expert 指定 expert slug，另外填写三项路由字段。工具参数 provider 是 LLM provider；插件配置 provider: spawn 是执行 backend。Agency 校验 backend 的 agentOptions 能力、Host 允许 route 与模型能力。出处 Addendum A03–A04。

effort 省略语义需按路径区分：Agency 的 resolveChildModelOptions 使用条件 spread 省略 reasoningEffort；core child-agent 在 routeChanged 时删除父 effort，因此“同 route + Agency 省略 effort”可能继承父 effort。官方子代理工具可以通过显式 reasoningEffort: undefined 表达清除旧值的路径，需与完全缺少属性区分。policy 模式固定传完整三字段，以明确的合法 effort 消除歧义；inherit 模式保持其原语义并报告实际结果。不要把某一工具的省略规则推广到全部 startActivation 调用。

native 模式找到已有 teamId/expertSlug 成员后，先检查 continuable 及运行态；running 成员被明确拒绝。满足复用条件后才发送消息并继续原模型，本次传入的新 member_models 不会改写该常驻成员。普通执行池大小 4 与 native 启动池的 4 分别理解；启动确认后成员仍可能工作。strict 的 teamMemberSchema 成员项只有 expertSlug/duty/instructions；外层 teamInputSchema 另含 id/name/goal/members/coordinator 等团队字段。模型覆盖位于调用参数。出处 A05–A07。

关键固定源码：

- [召唤参数](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L1118-L1321)
- [native 运行态检查、创建与复用](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-engine.ts#L211-L294)
- [Agency 省略 effort 的条件 spread](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/model-selection.ts#L373-L376)
- [Host child routeChanged 与继承 effort](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/child-agent.ts#L91-L110)

### D：按层实施

L1 参数桥：生成完整且验证过的 Agency 参数与预期 AU，主模型走原有召唤工具。标明仅参数建议与关联审计的覆盖。

L2 wrapper 或上游创建 adapter：使用正式 Host 工具执行管道，保留 root、scope、当前工具可见性、guard、输入日志、权限、取消和回执。直接调用工具对象的 execute 无法代替完整管道。原工具仍可访问时，覆盖它的直接调用入口；未知正式管道契约先做源码 spike。

L3 生命周期控制：复用成员计入当前 root 的实际工作与活跃状态，建立批量原子名额/预算预约、部分启动失败、取消、completion 和重启对账。4/3/2 是产品活跃上限，不以启动 Promise 池大小代替。

整队预约先得到全部名额再启动；容量不足时在首个启动前拒绝并给出可操作方案。若采用分批调度，必须跟踪实际工作终态与 resident 生命周期。异常时释放得到证据支持的槽位，已开始的调用按 usage 结算；未知 usage 待对账。

切档显示新建目标 route 与复用成员 retained route。首版使用新会话建立新团队；显式退役/重建和对话迁移待单独实现。禁止把“请求了新模型”记录成“已切换成功”。

模型绑定保存在本项目 namespace，以 source/teamId/expertSlug/revision 关联，在运行时构造 member_models。上游 Team JSON 只有经 schema 和消费代码支持的新字段才能生效。

可选专家库路线使用 agencyAgentsLibrary.catalog、agencyAgentsPersona.getPrompt、agencyAgentsTeams.snapshot/get；读取 enabledTeams、专家启用/冲突和 revision。当前没有 libraryOnly 配置开关，完整加载还会注册召唤工具及提示词。仅复用 persona 的模式需要真实产品设计与验收。

## 共同准入、账本与恢复

Host policy、用户绑定、能力、配置 revision 和 backend 身份分别校验。任何一项变化都可能让之前的决策失效。服务或配置不可读时保持可诊断的未就绪状态；原生权限机制继续发挥作用。

并发与 AU 使用同一个 root 所有者协调，分别预约。ledger 保存 sourcePlugin、teamId、role/expert、rootTaskId、dispatchId、activation/child、attemptId、route、effective effort、policyRevision、costModelVersion、实际权重快照、usage 完整度和状态。

同一 attempt 的流式与最终 usage 用替换/合并语义；模型 retry 单独记录。reasoning 已计入总 output 时只分解显示。缺失 usage、缓存或归因保留 unknown 与已知小计。外部 runtime、私有 SDK 调用及未接入工具列为覆盖外消耗。

已有请求结束、结果通过验收、账本结算、实际并发槽位释放分别认定。预算耗尽时被领取工作保留 blocked 和续办入口。取消和重启以检查点继续，避免自动重放有副作用的写任务。

## 宿主 Hook 使用限制

F：Host pre-execute 允许 allow/deny/cancel/ask，参数已记录并冻结；llm/stream 请求为只读且可重建。出处 Addendum H03–H04。D：在创建接缝生成完整新参数，用 Hook 做准入或观测，遵循原契约。

F：agent/created 在新成员首次 prompt 前可选模型；其他 listener 和恢复逻辑仍可覆盖。D：额外 lifecycle 适配仅作为固定版本、明确 opt-in 的受限方案，注明身份识别、顺序、恢复和外部 runtime 边界。优先预快照 bridge。

## 必须提交的证据

1. 适配矩阵与源码契约：F/D/V 分明，实际版本和来源锁一致。
2. Team 四份 route 一致性及冷恢复；Agency 单专家/批量/新团队/复用保持模型的独立结果。分别检查 Agency 同 route 省略 effort、变更 route 省略 effort、显式 effort 与官方工具显式 undefined 的行为；policy 路径始终提供完整三字段。
3. 正式工具管道、隐藏/拒绝工具、取消、深度及原始入口覆盖的反例测试。
4. 并发原子性、批量部分失败、4/3/2 实际活跃上限、usage unknown 和重启对账。
5. 根会话显式选择、预建空白 Session、单成员根入口、当前/下一步模型以及 UI 状态。
6. 未实现/未覆盖/未测部分的清单和最小后续动作。

当前阶段只报告已经达到的 L1/L2/L3 层级。source-grounded 的适配切口、编译通过、模拟测试、真实调用和完整联合验收分别提交证据。
