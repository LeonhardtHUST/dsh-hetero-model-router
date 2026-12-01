# DSH 异构团队插件：第三方团队插件兼容补充任务书

版本：0.2（兼容设计补充）  
调研日期：2026-12-01，Asia/Shanghai  
关联项目：`dsh-hetero-team-preset`  
关联文档：前版《DSH 异构多模型协作团队预设插件：工程任务书》0.1。

## 1. 结论与交付状态

建议将本项目的三档策略、模型绑定、能力校验和消耗账本提取为 Host 级共享路由服务；以独立 adapter 接入 Team Presets 和 Agency 的成员创建路径。自有三个 Agent Preset 与 `team_delegate` 保留为独立使用时的入口。

`dsh-agent-team-presets` 适合承担日常工程团队的角色、成员配置、Skills、工具权限和恢复；`@michengai/dsh-agency-agents` 适合按需调用领域专家及专家团。默认部署选择一个主团队编排入口，双编排器协同列为完成共享准入与账本后的高级组合。

本轮完成了固定源码阅读、兼容性设计和 manifest 范围检查。前版可运行 template 仍是离线策略参考；尚未开发、安装或在线验证生产 router 及本补充文档提出的适配器。

全文标记：**F** 为已核查源码事实，**D** 为本项目新增设计，**V** 为用户实际环境或联合部署验收。

## 2. 固定基线与兼容等级

| 组件 | 源码版本 | 固定提交 | 核查结果 |
|---|---|---|---|
| DeepSeek Harness | 0.2.3-alpha.3 | `841f76d3c51966375ebed9b25512ebce4ac02079` | 延续前版宿主基线 |
| dsh-agent-team-presets | 0.3.6 | `b571eb5918a59ffd3536372e6ebb10f759cb60f6` | 成员固定模型设置、持久成员快照、原生 continuable subagents |
| @michengai/dsh-agency-agents | 1.4.1 | `c26c8a760125be0da92c62941f999459733f3689` | 已有逐调用、逐专家、逐团队成员模型参数 |

**F：声明门槛。**Team Presets 的 `engines.dsh` 为 `>=0.2.2-rc.5 <0.3.0`；Agency 为 `>=0.2.2-rc.2 <0.3.0-0`。固定 DSH 的 manifest gate 使用 `semver.satisfies(..., { includePrerelease: true })`，存在 `engines.dsh` 时由它决定此项兼容检查。本轮按该谓词计算，两者在 `0.2.3-alpha.3` 上均返回 true。[T01][A01][H01]

**V：实际组合。**Team Presets 作者记录的验证版本为 `0.2.2-rc.5`，Agency 开发依赖固定为 `0.2.3-alpha.3`。manifest 通过仅证明版本声明满足门槛；安装依赖解析、实际加载、首次请求、取消和恢复仍需联合验收。[T02][A01]

| 兼容问题 | Team Presets 0.3.6 | Agency 1.4.1 |
|---|---|---|
| 源码层面可共存 | 有条件：保留各自命名空间与工具作用域 | 有条件：处理主会话提示词和召唤入口 |
| 原版成员独立选模 | 设置中的 provider/model/reasoningEffort | 调用参数 provider/model/reasoning_effort |
| 主模型便捷选择 | `spawn_team_member` 选预配置 member target | 三种 summon 工具及成员模型覆盖 |
| 原版逐任务接收独立 router 决策 | 缺少公开 resolver 接口；需适配创建代码 | 可构造现有工具参数；正式自动接入仍需 wrapper 或创建 adapter |
| 原版统一执行本项目三档预算 | 待共享准入和实际用量接入 | 待共享准入和实际用量接入 |
| 同会话切档影响已存在成员 | 需明确新建与继续的生命周期语义 | 原生常驻成员复用时继续原模型 |

以上“有条件”表示源码接缝可行；运行兼容状态在完成 V 前统一显示“待联合验证”。

## 3. Team Presets 的接入方案

### 3.1 已有能力与便捷路由

**F：**Captain 使用 Session 当前选定的模型；成员具有独立 provider、model、reasoningEffort，以及角色提示词、工具策略和 Skills。Settings 已有对应模型控件。成员 provider/model 任一留空时继承 Session route；显式 route 的空 effort 使用目标模型默认值。空字段的现有语义必须保留。[T02][T03]

**F：**`spawn_team_member` 的参数只有 `member/task/description/context`。其中 `context` 为 `fresh` 或 `fork`。其逐调用路由入口是成员 target。[T04]

**D：过渡方案。**创建 `builder-flash`、`builder-codex`、`reviewer-flash`、`reviewer-codex` 等固定槽位，使主模型以 member target 选择路由。也可创建三套静态 Team，沿用前版三档映射。该方案保留原生创建与恢复能力；模型比例和消耗预算属于提示约定及统计目标，待 adapter 提供自动执行约束。

### 3.2 正式动态适配位置

**F：**`src/application.ts` 在成员创建时读取最新成员 route，校验后写入 durable snapshot，再调用 `startActivation`。`src/member-runtime.ts` 从快照取 route，在创建/恢复流程中用 `agent.model.select()` 应用。[T04][T05]

**D：改动位置。**在 `application.ts` 当前第 476 行取得静态 route 后、第 477 行校验前，调用共享 router。把解析后的最终 route 交给已有校验，并写入第 490–511 行的成员快照。快照之外可在本插件日志保存 decisionId、policyRevision、costModelVersion 和预约状态；扩展上游快照时需显式 schema 迁移。

**D：保持一致的四份证据。**router 决策、成员 durable route、返回主模型的 configuredRoute、首次实际模型请求，必须指向同一 provider/model/effort。恢复默认使用冻结 route；切档作用于后续新建成员，已有成员的重新配置单独形成操作和审计记录。

普通 `subagent` 工具包装无法覆盖此插件内部直接调用的 `startActivation`。在底层 provider 提前选模，仍可能被成员快照覆盖。动态写全局 Team Settings 会影响共用同一 Team 的其他会话，因此逐任务策略保存在会话决策与成员快照中。[T04][T05]

### 3.3 工具、根会话与运行时边界

**F：**该插件使用执行 alias 转发至原生 continuable `spawn/fork`，自身负责成员身份和快照；架构文档明确无需额外 Agent Teams bundle。[T06]

**F：**其 custom 工具策略拒绝普通 `subagent/subagent_fork/workflow` 和 `run_code`；`spawn_teammate` 被引导至 preset 成员入口。[T07]

**D：**Team 模式继续以 `spawn_team_member` 为成员创建入口。router 作为下层服务参与决策。仅需咨询路由时可开放只读 `team_routes`；额外委派入口须经过同一权限、深度、预算与成员身份契约。

**D：**Captain 的根模型由 Session 选择控制。插件可在创建新会话时应用三档根模型默认值；对于当前会话的用户显式选择，界面显示实际值。选中单个 Team 成员作为根会话角色属于另一个入口，纳入单独适配范围及测试。[T03]

## 4. Agency 的接入方案

### 4.1 可立即利用的参数契约

**F：**当前 `1.4.1` 支持下列参数；旧文档摘要里的“专家始终继承主模型”仅描述早期版本。[A02][A03]

| 工具 | 模型参数 |
|---|---|
| summon_expert | provider、model、reasoning_effort |
| summon_experts | 批量默认三字段；每个 experts 项可覆盖 |
| summon_expert_team | 团队默认三字段；member_models 逐成员覆盖 |

**D：参数桥模板。**下列代码仅展示适配器构造参数的方式。`decisions`、`selectedTeam` 与 `taskBrief` 是本项目输入，字段名来自 Agency 真实工具 schema；代码本身没有派发模型请求。

```ts
const agencyArguments = {
  team: selectedTeam.id,
  task: taskBrief,
  member_models: decisions.map((decision) => ({
    expert: decision.expertSlug,
    provider: decision.route.provider,
    model: decision.route.model,
    reasoning_effort: decision.route.reasoningEffort,
  })),
};
```

**D：**每位成员显式填齐三字段，使用真实团队快照和稳定 expert slug。模型 ID 和 effort 从已验证目录绑定；保留用户别名“DeepSeek flash”，其对外 provider 为 `dsh-opencode-go`，最终 model ID 以本机目录解析结果为准。

**F：**Agency 会检查子代理 provider 的 agentOptions 能力、Host 授权路由及目标模型能力，再把结果传入创建 API。其插件配置中的 `provider: spawn` 指执行 backend；工具参数中的 provider 指 LLM provider。[A04]

### 4.2 参数桥与自动 wrapper 的分级

**D：L1 参数建议桥。**router 生成可供主模型使用的完整 Agency 参数与预计消耗。主模型通过原有召唤工具执行。该层提供便捷路径与审计关联；强制预算需要额外准入。

**D：L2 wrapper 或上游创建 adapter。**wrapper 必须通过宿主正式工具管道执行 Agency 工具，保留当前 root、scope、工具可见性、参数日志、权限、取消和回执。原工具如果不在调用者当前合法工具集合内，不能通过直接调用 `.execute()` 绕过限制。原工具仍可直接访问时，强制预算覆盖它的所有入口；只计算 wrapper 的调用不足以形成全局约束。

**D：L3 完整运行控制。**新增成员批量预约、并发约束、常驻成员复用策略、全调用树用量及恢复。正式宣称“三档执行控制”以前完成该层验收。

### 4.3 必须保留的边界

**F：常驻复用。**原生模式通过稳定的 teamId/expertSlug 找到已有队友时，调用 sendMessage 并继续创建时模型；本轮 member_models 不重新换模，结果可能附带说明。[A05]

**D：**切档界面区分“后续新建使用新档位”和“已有成员实际保持原档位”。首版使用新会话建立新团队；成熟 adapter 可增加显式退役/重新创建方案。需要恢复的任务与成员对话必须有明确迁移策略。

**F：并发。**普通团队与批量专家的执行池上限固定为 4。原生团队路径在启动确认后返回，因而该池限制启动并发；它无法证明同时工作的常驻成员总数最多 4。团队 schema 允许 2–8 位成员。[A05][A06][A07]

**D：**前版 4/3/2 的活跃子代理上限，需要覆盖 Agency 的实际 activation 生命周期。首版可对整队原子预约名额，容量不足时在启动任何成员前拒绝。按批次执行超过上限的大团队，须增加成员级生命周期适配。宿主自身的容量门禁继续生效；插件执行更低的档位限额时也采用原子占位，避免“读取数量后再创建”的竞态。并发控制与总 AU 预算分别验收。

**F：持久模型字段。**Agency 的 strict teamMember schema 只有 expertSlug/duty/instructions；模型覆盖位于调用参数。[A07]

**D：**把三档绑定保存在本项目命名空间，以插件来源、teamId、expertSlug、revision 建索引，运行时转换为 member_models。Team JSON 新字段须经过上游 schema 与消费代码支持。

### 4.4 专家库复用的可选路线

**F：**Agency 提供 `agencyAgentsLibrary.catalog()`、`agencyAgentsPersona.getPrompt()`、`agencyAgentsTeams.snapshot()/get()`，Remote 还提供 getCatalog/getPrompt/getTeams。[A08]

**D：**可通过桥接读取专家 persona，再交给统一团队编排器创建成员。桥接需检查 `snapshot.enabledTeams.includes(team.id)`、专家启用列表、专家冲突状态及 revision，并承担 persona、权限、取消、恢复和结果汇总的适配。当前 Config 未提供 `libraryOnly` 开关；完整加载还会注册召唤工具及提示词。将“只使用专家库”做成显式产品模式后再宣称支持。[A07][A09]

## 5. 共享 router 与配置归属

以下结构全部为 **D**：

| 模块 | 职责 |
|---|---|
| Host 路由服务 | 三档策略、角色到逻辑模型映射、Host allowlist 交集、能力校验、预约、审计 |
| 自有 preset/tool adapter | 新会话三档入口、team_routes、独立团队场景下的 team_delegate |
| Team Presets adapter | 创建前解析 route，冻结最终成员配置，记录恢复身份 |
| Agency adapter | 生成真实 summon 参数，处理创建/复用、批量预约和工具管道 |
| 用量 observer/enforcer | 关联真实请求及 activation，统计 AU、执行准入、报告范围外调用 |
| Settings | 显示候选和实际模型、effort、绑定模式、切档范围、版本与集成覆盖 |

路由服务输入至少含 sourcePlugin、teamId、member/role identity、task summary、调用父会话、requested route、可信配置来源、策略版本、预算状态、取消信号。输出至少含完整 route、decisionId、原因、策略/能力/成本快照及预约标识。这些是拟新增契约。

绑定模式明确区分 `fixed`、`inherit`、`policy`。旧设置默认按原语义迁移；启用 policy 表示用户把该角色交由三档策略管理。模型临时提出的 route override 与 UI 保存的显式固定绑定分别记录来源。所有决策都满足 Host 权限与用户配置交集。

Team Presets 继续管理团队与成员信息；本插件管理档位、逻辑 Codex/Flash 槽位、模型选择策略和预算。Settings 可提供跳转或通过正式 adapter 增加策略控件。共享字段只设一个持久所有者，避免两个设置页相互覆盖。

### 宿主扩展点的使用范围

**F：**`startActivation` 提供 agentOptions。Host 工具 pre-execute 的决策为 allow/deny/cancel/ask，参数在管道中已经记录并冻结；此钩子不提供参数重写接口。AgentLoop 的 llm/stream 请求同样要求保持可重建、只读。[H02][H03][H04]

**D：**在创建前适配并提交完整决策；pre-execute 用于合法准入或拒绝，llm/stream 用于观测及请求准入。

**F/D：**`agent/created` 在本地新建成员首次 prompt 前可以修改选择，但其他 listener 可以再次改模，且缺少完整任务与来源上下文。Team Presets 已使用此阶段应用自己的快照。仅将额外 lifecycle 兼容方案作为固定版本、明确 opt-in 的受限路径；它不覆盖外部运行时，也不默认重路由恢复会话。[H05][T05]

## 6. 推荐的具体插件组合

| 场景 | 团队入口 | 模型与策略组合 | 推荐状态 |
|---|---|---|---|
| 日常开发、持续协作 | Team Presets | 单一 Codex LLM owner + dsh-opencode-go + 本项目 Team adapter | 首选目标组合；当前可先配置固定槽位 |
| 技术评审、领域咨询 | Agency 专家/专家团 | 同一组 provider + 本项目 Agency adapter；原生团队模式按需启用 | 独立 profile/会话使用最清楚 |
| 固定工程团队加领域顾问 | Team Presets 主持；Agency 单专家按需咨询 | 两个 adapter 共用同一预算与权限服务 | 完成跨入口测试后启用 |

Team Presets 场景需要原生 continuable subagent 能力。Agency 选用原生团队模式时，依据它的 engine 探测准备 agentTeams 与协调工具。二者的执行 backend 与 LLM provider 分别配置。

Codex provider 继续沿用前版单一 owner 决策：已提供 `openai-codex` 的有效实现保持唯一，同 ID 的 provider 注册冲突列入预检。Flash 对外绑定 `dsh-opencode-go`；其显示别名和精确 model ID 分开保存。

双插件高级组合中，普通成员只执行职责内任务，主会话统一派发。必须显式处理新 `team_delegate` 类工具的子代理可见性和深度限制；Agency 原有 deny 清单不会自动包含未来工具。预算按真实全调用树归集。[A10]

Team Presets 的 dsh-context/dsh-better-sidebar 卡片补丁用于 Preset 标记显示。它属于独立、可选的 UI 集成，验证模型路由组合时无需启用。[T08]

## 7. 三档策略的继承与验收口径

延续前版 D：高质量、默认、经济的 Codex:Flash 参考工作量软目标为 70:30、35:65、10:90；Codex effort 为 xhigh/high/medium，Flash effort 为 max/high/low。均先经目标 provider 的实际能力验证。根模型默认 C/C/F，用户当前 Session 的显式选择单独显示。

参考 workload 与成本系数固定时，规划 AU 保持高质量 > 默认 > 经济。调用次数、团队人数、活跃并发和 token 工作量分别计量；人数比例不会自动形成 token 比例。实际消耗受任务、上下文、重试与复用影响，报告真实数值及偏差。

接入第三方插件后，把所有受管理请求归入账本：主会话、Team Presets 成员、Agency 新建及复用成员、重试和汇总。显示“决策覆盖”和“计账覆盖”两个状态；来源不明或缺失用量标为 unknown。在覆盖不足时，UI 不显示“全团队硬预算已保证”。

## 8. 实施拆分

| 阶段 | 可交付结果 | 完成门槛 |
|---|---|---|
| P0 | 固定宿主/插件版本、来源锁、manifest 与加载诊断 | 两插件独立加载；真实 provider/model/effort 预检 |
| P1 | 共享策略核心、逻辑模型槽位、设置页与决策记录 | fixed/inherit/policy、权限交集与三档单元验收 |
| P2 | Agency 参数桥和正式 wrapper 原型 | 单专家/批量/新团队逐成员 route；工具日志与取消贯通 |
| P3 | Team Presets 创建前 resolver bridge | route、durable snapshot、首次请求、恢复一致 |
| P4 | 跨插件预约、AU、复用治理与组合测试 | 4/3/2 活跃上限、预约释放、跨入口预算覆盖 |

P2 适合快速证明参数集成；P3 完成日常工程默认组合。将 upstream adapter 以小范围 PR 提交，或使用固定 commit 的兼容 fork。发布说明逐项标明实际测试宿主和插件版本。

## 9. 新增验收用例

以下用例均为 **D/V**，尚未执行联合环境测试：

1. **真实版本加载**：同一受测宿主加载两个固定版本；验证 manifest 门槛、依赖解析及 scope 服务齐备。
2. **首次请求证据**：决策 route、成员快照、model/selection、首个 request/header.config 一致；roster 标签仅作显示参考。[T09]
3. **静态与策略绑定**：fixed 保留明确模型，inherit 保留父级语义，policy 执行三档；并发会话之间无逐任务全局设置污染。
4. **Team 恢复**：进程重启后成员恢复冻结 route、persona、工具权限与 Skills；新档位作用于新建路径。
5. **Agency 创建与复用**：新建成员应用 member_models；复用时报告实际 retained route；升级请求不误报成功换模。
6. **Host allowlist 与能力**：未授权 route、未知 ID、非法 effort 在创建前失败；注册表或策略 revision 变化触发重新检查。
7. **工具管道**：wrapper 原调用与内层召唤均可审计，scope/guard 保留；隐藏的工具无法通过直接调用实现绕过；原生 native 返回启动确认后继续等待实际任务完成。
8. **全树并发与预算**：高质量/默认/经济分别遵守配置的 4/3/2 上限；计入 starting、resident 和 stopping，复用成员同样占用应计名额。启动前失败可释放预约；启动后按确认终态释放并发槽位，按已知 usage 结算 AU，usage 未知时保留待对账状态及保守预算占用。仅恢复元数据、没有执行工作的维护性恢复单独处理。[H06]
9. **递归与多入口**：Agency 子代理及 Team 成员无法通过新工具绕过深度或预算；原始召唤工具与兼容入口共享同一准入状态。
10. **根入口与 UI**：Captain 保留 Session 选择，单成员根会话入口单独核验；界面区分期望/实际模型、未接入入口、计账未知、版本未验证和常驻复用。

## 10. 固定源码索引

- [T01：Team Presets package.json](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/package.json)
- [T02：Team Presets 当前 README](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/README.md#L21-L69)
- [T03：成员与 Captain 类型](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/types.ts#L30-L90)；[route 解析](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/presets.ts#L271-L294)；[成员设置 UI](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/client/TeamAgentView.tsx#L366-L392)
- [T04：成员创建](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/application.ts#L407-L548)
- [T05：快照模型应用](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/member-runtime.ts#L589-L630)
- [T06：运行时架构](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/developer/architecture.md#L9-L18)
- [T07：工具 guard](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/tool-policy.ts#L156-L195)
- [T08：可选卡片集成](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/guide/integrations.md#L1-L32)
- [T09：模型证据与兼容版本说明](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/reference/troubleshooting.md#L19-L46)
- [A01：Agency package.json](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/package.json)
- [A02：Agency 1.4.0–1.4.1 变更](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/CHANGELOG.md#L3-L16)
- [A03：单专家与批量工具](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L1118-L1205)；[团队 member_models](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L1262-L1321)
- [A04：模型选择授权与预检](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/model-selection.ts#L262-L377)
- [A05：原生团队创建、复用及回执](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-engine.ts#L218-L294)
- [A06：团队执行池](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-runtime.ts#L87-L118)
- [A07：持久团队 schema 与启用快照](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-contract.ts#L32-L90)
- [A08：库服务注册](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L911-L923)；[Remote 团队与目录](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/remote.ts#L59-L81)
- [A09：插件 Config](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L242-L300)
- [A10：Agency 委派工具范围](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-engine.ts#L13-L108)
- [H01：DSH manifest prerelease 兼容算法](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/boot/app-boot/src/plugin-compatibility.ts#L51-L76)
- [H02：startActivation 请求契约](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/types.ts#L152-L198)
- [H03：工具 pre-execute 契约](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/tools/src/contracts.ts#L381-L394)；[工具执行管道](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/tools/src/index.ts#L486-L525)
- [H04：llm/stream 只读请求契约](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L65-L78)
- [H05：本地子代理创建与初始化](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/manager.ts#L347-L432)
- [H06：Host 原子容量预留](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/activation.ts#L15-L40)；[创建门禁和维护性恢复](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/manager.ts#L889-L904)

**推荐实施目标：Team Presets 管工程团队，Agency 提供按需专家，两条入口通过明确 adapter 使用同一模型策略和消耗账本。**
