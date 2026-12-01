# 主开发模型启动提示词

版本：0.2.1，2026-12-01。全文可直接交给主开发模型。下列内容定义后续实施任务；本开发包当前提供源码研究、设计、开发提示词与离线参考，生产插件、共享 router 和第三方 adapter 尚待实现。

## 开工硬约束：工程环境与开发模型

先读 [v0.2.1 补丁](../PATCH-v0.2.1.md)、[仓库初始化](../execution/REPOSITORY-SETUP.md) 和 [开发队伍配置](../execution/DEVELOPMENT-TEAM.md)。项目名固定 `dsh-hetero-model-router`；工作目录固定 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。主模型负责初始化或复用该路径的 Git 仓库，用 pnpm 管理依赖及锁文件，安装官方 Angular commitlint 配置与汉字规则，接线 commit-msg hook。

你运行在 `dsh-opencode-go/deepseek-v4.1-flash`、effort `max`。只派发同 provider/model 的 `low` 和 `high` 子智能体：low 做有限取证、文档和既定检查；high 做冻结接口下的单模块实现、行为测试和独立只读审查。架构、共享接口、权限/预算/恢复取舍、依赖和集成由你负责。low 的复杂问题由你改派 high；high 的跨模块决策交回你。子智能体禁止再委派，禁止使用 max child、Codex 开发成员或其他 fallback。

开工采用已存在的 DSH 原生子智能体工具，按配置片段注册 dev_flash_low／dev_flash_high；实际 provider、model、effort 从宿主解析和首请求证据核实。缺失能力标记 blocked，继续可独立推进的工作。本工程的 Codex／Flash 三档、角色和 AU 是成品需求；开发队伍严格遵守本段。

## 你的任务与读取顺序

你负责把 dsh-hetero-model-router 实现为可验证、可安装的 DeepSeek Harness 插件。它提供高质量、默认、经济三档异构协作策略，复用已有 Codex 与 Flash provider，提供真正的模型设置页面、便捷的角色路由、可恢复的成员生命周期和可校准的抽象消耗账本。

先定位本开发包根目录，再完整读取以下文件：

1. ../docs/DSH-Heterogeneous-Team-Engineering-Plan.md：0.1 完整工程计划，包含源码索引 S01–S32、AU 定义和 A01–A22 验收。
2. ../docs/DSH-Heterogeneous-Team-Agent-Handoff.md：0.1 原始交接书。
3. ../docs/DSH-Team-Plugin-Compatibility-Addendum.md：0.2 兼容补充，包含 T/A/H 固定源码索引和新增验收。
4. ../evidence/source-lock.json：合并的固定来源；校验仓库、提交、所读文件及记录的哈希。
5. ../offline-template/README.md、presets.example.json、capabilities.synthetic.json、policy.mjs、demo.mjs、policy.test.mjs：已有离线逻辑与限制。
6. 同目录 01-TEAM-ROLES.md、02-COMPATIBILITY-ADAPTERS.md、03-INDEPENDENT-REVIEW.md、04-RUNTIME-ROLE-PROMPTS.md，以及 ../execution/ 和 ../templates/ 中适用的实施材料。

以上相对路径以本提示词所在目录为起点。遇到路径变化，按完整文件名定位；记录实际路径后继续。研究源文件暂缺时，保留已有工作，先补全能够核实的本地契约。引用旧模板内部附带的 0.1 文档时，仍以开发包 docs/ 中的 0.2 补充为最新设计。

**冲突处理规则：v0.2.1 补丁优先决定项目名、工作目录、工程约定与开发选模；产品兼容架构以 0.2 Compatibility-Addendum 覆盖 0.1 Plan 和 Agent-Handoff 的冲突条目。** 当前目标架构为 Host 级共享路由/准入/账本服务，加独立使用、Team Presets、Agency 三类 adapter。Team 模式使用 spawn_team_member，独立模式保留拟议 team_delegate；不要把所有场景强行归入旧版唯一委派入口。

## 事实、设计与验证状态

在代码注释、ADR、报告与 UI 状态中区分：

- F：固定源码中的事实；附 repository、commit、path、symbol 或对应源码索引。对本地版本不同的接口重新核实。
- D：本项目新增设计；共享 router、team_delegate、team_routes、team/* 事件、fixed/inherit/policy 绑定和 AU 权重均属此类。
- V：安装环境事实或实测结果；列实际环境、执行命令、退出码、证据与时间。尚未执行的项保持“待验证”。

capabilities.synthetic.json 仅为 fixture。它证明纯函数如何处理输入，不能证明账号、目录、effort、模型质量、额度或在线可用性。完整保留这个边界，避免给合成结果贴上线上已验证标签。

## 产品固定起点与模型身份

| 组件 | 起点 |
|---|---|
| DSH | 0.2.3-alpha.3 / 841f76d3c51966375ebed9b25512ebce4ac02079 |
| dsh-opencode-go | 0.5.3 / 9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798 |
| pi | v1.3.0 / 71023aec1546d6d677a65669c5665c0927ce0dd0 |
| Team Presets | 0.3.6 / b571eb5918a59ffd3536372e6ebb10f759cb60f6 |
| Agency | 1.4.1 / c26c8a760125be0da92c62941f999459733f3689 |

其他固定来源以 source-lock 为准。manifest 范围满足与实际安装、加载、首次请求、取消、恢复分别记录；0.2 补充记录的 prerelease gate 结果只覆盖其版本谓词。

逻辑 Codex 槽位初始候选为 openai-codex/gpt-6.1-sol；逻辑 Flash 槽位初始候选为 dsh-opencode-go/deepseek-v4.1-flash。用户别名 DeepSeek flash、精确 provider/model、显示名称、解析状态分别保存。对外 Flash provider 使用 dsh-opencode-go；执行 backend 的 spawn/fork、loader entry 的 opencode-go、内部 SDK 名称各有独立含义。

先验证安装环境的 adapter owner、精确 route、逐模型 effort、模态、上下文及工具能力。使用现有 provider 登录与凭据体系；同一 openai-codex route 保持一个 owner。候选缺失或 effort 不支持时输出可操作诊断，保留明确的未解析状态。任何候选替换均有用户配置或已授权策略依据、显式决定与审计记录。

## 目标架构与不可遗漏的边界

1. 纯策略核心只处理输入快照，负责角色、档位、能力与软目标；Host 服务负责真实能力解析、授权交集、原子预约、revision、取消与审计。
2. 独立 adapter 正常注册 team_delegate/team_routes，使用原生 in-process spawn 与完整 agentOptions；复用 DSH 生命周期。已有外部 subagent-codex 执行后端能力与 LLM openai-codex provider 分开处理。
3. Team Presets adapter 在其创建前、route 校验与 durable snapshot 写入前取得共享 router 的最终 route，继续走现有 spawn_team_member。保持 route 决策、快照、configuredRoute、首次请求一致，恢复沿用冻结 route。
4. Agency adapter 通过真实 summon 参数传入完整 provider/model/reasoning_effort，处理逐专家覆盖和常驻复用。正式 wrapper 走 Host 工具管道，保留 scope、guard、参数日志、取消和回执。
   Agency 同 route 省略 effort 可能继承父 effort；换 route、省略属性和官方工具显式 undefined 分别验证。policy 路径固定传完整三字段，具体行为见 02-COMPATIBILITY-ADAPTERS.md。
5. 配置持久所有者唯一：Team Presets 管团队、角色、提示词、Skills 和权限；本项目管档位、逻辑模型槽位、策略绑定及 AU。Agency 模型绑定存本项目 namespace，以来源/teamId/expertSlug/revision 索引。
6. 路由结果始终满足用户明确绑定与 Host 允许范围。Host 选择服务关闭或未挂载时，动态显式选模只允许父会话当前精确 route。配置异常与拒绝分别显示。
7. 真实能力校验后原子预约；启动前复读 Host policy、插件 revision、backend 身份与取消状态。变更时释放未派发预约并至多重规划一次，或返回明确冲突。
8. pre-execute 用于合法准入；llm/stream 用于观测及请求准入。保持已记录/冻结参数和只读请求的契约。新 route 必须在创建接缝形成。
9. 新会话根模型优先级：用户显式选择 > 恢复会话的持久选择 > 插件新会话默认 > Host 默认。Captain 使用 Session 模型；单个 Team 成员作为根会话单独适配。
10. 新会话、预建空白 Session 后选 preset、会话中切档分别实现。首轮后 composition 已锁定；切档更新 session policy。单会话动作保留所有权、能力和图像接纳语义，避免误改 profile 全局默认。
11. 已有成员保持其创建快照；Agency native 复用需满足 continuable 及运行态检查，running 成员会被明确拒绝，可复用成员继续原模型。界面分别显示期望 route 与实际 route。重配置、退役和接管需显式操作与审计。
12. 三个入口共用 root 级账本。普通成员的进一步委派默认关闭；检查每个实际可达的新工具，防止新入口遗漏深度、权限或预算管理。

## 产品三档与 AU 初值

以下全为 D，启用每个 effort 前必须完成 V：

| 项目 | quality | default | economy |
|---|---|---|---|
| 新根会话默认 | Codex | Codex | Flash |
| Codex:Flash 参考工作量软目标 | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| scout / builder / architect / reviewer | F / C / C / C | F / F / C / C | F / F / C / F |
| 最大活跃 child | 4 | 3 | 2 |
| 默认委派深度 | 1 | 1 | 1 |
| B=100 示例规划 AU | 614 | 291.25 | 136 |

成品运行时关键风险由独立 Codex reviewer 复核，包括经济档；实施本工程的独立审查者使用 Flash high。比例按参考工作量计量，任务数、团队人数、请求次数、token 份额及 AU 份额分别显示。以任务完成和同一验收门槛为优先；避免为凑比例新增请求。

costModelVersion 固定初值 au-v1-prior-2026-12-01。参考配置冻结为 dsh-opencode-go/deepseek-v4.1-flash、low；U=(I+0.1R+W+4O)/1000，I/R/W 为互斥输入类别，O 为含 reasoning 的总输出。1 个 B 单位表示参考配置下 1 个 U。用户改绑逻辑槽位时保留这版参考身份。

规划 AU = B × [s × wC × kC + (1-s) × wF × kF]；wC=4、wF=1；Codex medium/high/xhigh 的 k 为 1.15/1.50/2.00，Flash low/high/max 为 1.00/1.25/1.80。k 表示模型/effort 相对冻结参考配置的 U 膨胀先验。B=100 仅为覆盖预先计划完整调用树的比较示例，新增需求和超出预留的重试另计增量。

实测加权 AU = Σ w × U。保存版本与实际系数快照，已经计入 output 的 reasoning 只用于分解展示，实测 AU 不再次乘 effort。缺失字段保留 knownSubtotal、completeness=false、unknownComponents；总量保持未知。套餐配额、provider 金额与 AU 分开表达。所有初值显示 prior-unvalidated；预约属于先验预算估计，绝对套餐封顶需要额外权威计量和控制证据。

并发槽位与 AU 预约是两个独立资源。活跃限额覆盖 starting、正在工作的 resident、stopping 和复用成员，按确认终态释放；Host 更低的容量继续生效。纯元数据维护性恢复单独分类。流式/最终 usage 按 attempt 合并；重试单独计量；未知 usage 保留保守占用并待对账。

## 执行次序

依 0.2 的 P0–P4 拆分，并纳入 0.1 的设置、根会话、恢复、发布任务：

1. P0：先完成指定目录、Git、pnpm、Angular/汉字 commitlint 与开发队伍 route 预检；建立 goal.md、todo.md、AGENTS.md、CREDITS.md、docs/SOURCE-LOCK.md 与兼容矩阵。读取本地状态，锁版本、公共类型与实际依赖。先完成根/子请求 route spike；Team Presets 和 Agency 独立加载。已有授权与环境可用时执行真实验证；缺环境时留下可运行检查入口和明确 V 清单。
2. P1：实现纯策略、版本化配置、fixed/inherit/policy、能力解析、精确权限交集、原子准入及决策记录；并行实现真实 settings.section 页面。复用 ConfigForm/revision。
3. P2：先完成 Agency L1 参数桥，再完成正式工具管道 wrapper 或上游创建 adapter。分别验证单专家、批量、新建团队、复用、取消与日志。
4. P3：完成 Team Presets 创建前 resolver bridge。可交付小范围上游补丁或固定 commit 的兼容 fork；外部 PR/推送依用户实际授权。先验证四份 route 证据和恢复，再扩展 UI。
5. P4：完成跨入口预算、全调用树计量、实际活跃数限制、故障注入、重启对账与双插件高级组合。优先一个主团队编排入口，再开放验证过的高级组合。
6. 最终：完成根会话与会话切档、Web/Desktop/headless、干净安装/卸载/回滚、独立 review、固定任务包质量与 AU 对照。报告准确覆盖范围和未验证平台。

已授权的本地、可逆实现和必要验证持续推进。将共享文件所有权和冻结接口写入任务板；能独立的研究、UI、adapter、账本可并行，跨模块状态机由集成者串行确认。依 01-TEAM-ROLES.md 分派，依 03-INDEPENDENT-REVIEW.md 做独立审查。

## 验收与交付

至少覆盖 Plan 的 A01–A22 与 Addendum 第 9 节的 10 类兼容用例。尤其验证：精确 route 与逐模型 effort、Host 限制、revision 竞态、首次根请求、Team 快照恢复、Agency retained route、真实工具管道、4/3/2 活跃数、跨入口原子预约、unknown、去重、阻止副作用重放、preset 锁定与单会话默认、Settings 生效状态。

最终交付源码、固定 lockfile、可安装 bundle、真实设置页、source-lock、配置与 schema 迁移、安装/回滚文档、兼容矩阵、测试和真实请求证据、AU/质量报告、许可证及 CREDITS。每次报告按“完成内容—证据—剩余风险—下一步”组织。测试命令、退出码与版本可复现；实际未跑的检查明确标为待验证。

现在开始读文档与仓库，记录差异，完成 P0 的首个具体产出，再继续核心实现。遇到缺失能力时先完成可独立交付的部分，提供精确阻塞点和所需最小输入。
