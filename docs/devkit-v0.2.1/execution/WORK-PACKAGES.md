# v0.2.1 开发工作包

状态：**全部待实施**。本文件把既有计划与兼容补充转成执行顺序、文件所有权和交付门槛。开发指令包版本为 `0.2.1`；生产插件版本由实施项目另行确定。

规范输入为 [完整工程计划](../docs/DSH-Heterogeneous-Team-Engineering-Plan.md)、[原开发交接书](../docs/DSH-Heterogeneous-Team-Agent-Handoff.md) 和 [兼容补充](../docs/DSH-Team-Plugin-Compatibility-Addendum.md)。第三方适配按兼容补充执行；独立三档 preset 的产品要求继续保留。完整验收见 [ACCEPTANCE-MATRIX.md](ACCEPTANCE-MATRIX.md)。所有下文拟议路径、脚本、服务、字段和证据格式均属本项目设计。

开工执行 [v0.2.1 补丁](../PATCH-v0.2.1.md)、[仓库初始化](REPOSITORY-SETUP.md) 与 [开发队伍配置](DEVELOPMENT-TEAM.md)。所有生产工作在 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`；主模型 Flash max，子智能体只用 Flash low/high，provider 都为 dsh-opencode-go。max 冻结架构和接口、管理根配置并集成；low 做有限取证/文档/执行检查；high 实现受界模块和独立审查。产品三档属于下面的成品需求。

## 1. 固定边界与开工输入

| 对象 | 版本／提交 | 使用规则 |
|---|---|---|
| DSH | `0.2.3-alpha.3` / `841f76d3c51966375ebed9b25512ebce4ac02079` | 第一条支持线；使用公共类型与真实安装锁文件 |
| dsh-opencode-go | `0.5.3` / `9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798` | 对外 LLM provider 为 `dsh-opencode-go` |
| pi | `v1.3.0` / `71023aec1546d6d677a65669c5665c0927ce0dd0` | 固定 DSH 的 Codex 目录与映射参考 |
| Team Presets | `0.3.6` / `b571eb5918a59ffd3536372e6ebb10f759cb60f6` | 采用创建前 resolver bridge；保留其成员快照与权限 |
| Agency | `1.4.1` / `c26c8a760125be0da92c62941f999459733f3689` | 通过真实模型参数桥与受控创建路径接入 |

其余上游研究基线和文件证据见 [source-lock.json](../evidence/source-lock.json)。提交哈希是来源锁；实际安装包、依赖解析及运行环境仍须记录。两个团队插件在固定 DSH 上通过带 `includePrerelease: true` 的 manifest 范围检查，运行兼容性保持待验收。

默认槽位：Codex 候选 `openai-codex/gpt-6.1-sol`；Flash 用户别名 `DeepSeek flash`，对外 provider `dsh-opencode-go`，文档候选精确 ID `deepseek-v4.1-flash`。别名、候选 ID、运行时解析后的 ID、显示名分别存储。在线精确解析与 effort 验证完成后才可启用。合成目录保持 `fixtureOnly`，不得进入正式调用的能力判断。

| 档位 | 根默认 | Codex:Flash 基础工作量软目标 | Codex / Flash effort | 活跃 child 上限 | 先验 AU，B=100 |
|---|---|---|---|---:|---:|
| 高质量 | Codex | 70:30 | xhigh / max | 4 | 614 |
| 默认 | Codex | 35:65 | high / high | 3 | 291.25 |
| 经济 | Flash | 10:90 | medium / low | 2 | 136 |

这些数字来自设计先验 `au-v1-prior-2026-12-01`。规划排序在固定参考工作量和参数下验收；实际质量、消耗与订阅额度分别提供证据。

## 2. 工作包总表

| 工作包 | 状态 | 对应原计划／补充 | 依赖 | 主要完成门槛 |
|---|---|---|---|---|
| WP0 环境、来源与契约 spike | 待实施 | 原 WP0；补充 P0 | 无 | 锁定构建；两个真实 route；root/child 首请求证据 |
| WP1 共享路由与配置核心 | 待实施 | 原 WP1；补充 P1 | WP0 的真实类型与目录契约 | fixed/inherit/policy、版本校验、纯策略与 AU |
| WP2 原生独立入口 | 待实施 | 原 WP2 | WP0、WP1 | 三个 preset、team_delegate/team_routes、真实 spawn |
| WP2A Agency 适配 | 待实施 | 补充 P2 | WP0、WP1、WP2 的准入契约 | 单专家／批量／团队参数、执行管道、创建与复用 |
| WP2T Team Presets 适配 | 待实施 | 补充 P3 | WP0、WP1、WP2 的准入契约 | 创建前决策写入快照；恢复与首请求一致 |
| WP3 设置页面与配置归属 | 待实施 | 原 WP3；补充 P1 | WP1；可与 WP2 系列并行 | 真实 UI 保存闭环、revision 冲突和能力诊断 |
| WP4 根会话与生命周期 | 待实施 | 原 WP4；补充 P3/P4 | WP2、WP3；接入 WP2A/WP2T | 根选择来源、切档边界、resident/reuse 与恢复 |
| WP5 全树账本与共享准入 | 待实施 | 原 WP5；补充 P4 | WP2 系列、WP4 | 真实 attempt 计量、原子预算／容量、未知对账 |
| WP6 联合验收与校准 | 待实施 | 原 WP6；补充 P4 | WP2 系列—WP5 | A01–A22、C01–C10 的运行证据与任务包报告 |
| WP7 打包发布与交接 | 待实施 | 原 WP7 | WP6 | 干净安装、卸载回滚、文档与可复查证据包 |

WP0 先建立最小可编译 spike。真实模型目录暂不可用时，可继续不依赖在线结果的工程工作，并把在线门槛记录为 blocked；发布门槛仍保持待验收。并行任务采用独立文件所有权；共享契约、lockfile、宿主注册入口由集成负责人串行合并。

## 3. 分包实施指令

### WP0：环境、来源与契约 spike

**建议所有权：**仓库根构建文件、`docs/SOURCE-LOCK.md`、`docs/COMPATIBILITY.md`、最小 spike 与环境诊断；团队适配器源文件由后续包负责。

1. 在指定路径初始化或复用 Git 仓库，设置 package.name，使用 pnpm 并记录 packageManager/锁文件；安装 Angular commitlint、汉字规则与 commit-msg hook，完成 DEV01–DEV02；预检开发主/子 route，记录 DEV03–DEV04。建立 `goal.md`、`todo.md`、`AGENTS.md`、`CREDITS.md`；记录所有权、受支持 profile、包管理器和版本。依据源仓库 license 保留必要声明。
2. 核对固定提交、实际安装包、peer 解析与单一 `openai-codex` adapter owner；记录 DSH、Node、OS、插件版本和构建命令。对基线差异提交明确决策，保留支持矩阵。
3. 完成 host/client 编译和打包 smoke；从真实 package scripts 登记类型检查、构建、单元、host、UI、在线、恢复和压力测试的可执行命令。这里的测试类别属于本项目验收组织，具体命令以实际实现为准。
4. 读取真实 provider/model/effort metadata，保存脱敏能力快照、时间及 owner；精确解析两个默认候选。缺失时保留 unresolved，提供真实目录选择。
5. 建最小 root/child spike：本项目管理的新 root 首请求使用选定路线；原生 `spawn` child 用完整 `agentOptions` 选模；验证 Host allowlist、取消和实际请求证据。

**交付：**仓库/工具配置和开发 route 证据、来源差异表、可重现构建记录、产品两条路线解析记录、root/child 脱敏请求证据。Codex child 在线验收保持独立待测项，遵守开发队伍限制与后续产品验收授权。关联 A01–A06、A09、C01–C02。manifest、构建、精确解析、首请求分列结果。

### WP1：共享路由与版本化配置

**建议所有权：**`src/host/config.ts`、`catalog.ts`、`policy.ts`、共享 route-service 类型及对应单元测试。

1. 提取 Host 级共享路由服务，由独立 preset、Agency、Team Presets adapter 调用。输入保存来源插件、team/member 身份、父会话、任务摘要、可信配置来源、请求路线、取消信号及 revision。
2. 实现 `fixed/inherit/policy`。旧配置按原语义迁移；用户 UI 固定绑定与模型临时 override 分开记录。对已解析的完整路线执行 Host 许可交集、实际能力校验及启动前复查。
3. 保留用户别名、精确 ID 与解析状态；每个目标模型独立查询 effort。`undefined/off/显式 effort` 分开处理；三档 policy 路径提交完整 effort。fixed/inherit 兼容路径保留来源插件既有省略语义：官方工具显式 pair 的省略会清除旧 effort；Agency 同 route 且返回对象省略属性时可继承父 effort，改变 route 时清除；Team snapshot 经 model.select 的省略使用目标默认。A06 分入口验收 requested/effective。
4. 实现三档纯策略、工作量软目标偏差记录、有界升级、AU 先验与实际用量计算。实际 AU 使用互斥 input/cache 和已含 reasoning 的 output；effort 膨胀系数只用于预测。
5. 配置变更使用官方 volatile/ConfigForm 通道；分别记录本项目 policy revision、Host 授权版本和 adapter 身份。一次异步校验完成后，复读独立输入；变化最多重规划一次。

**交付：**共享契约、迁移说明、纯逻辑测试、失序／unknown／非法授权的反例。关联 A02、A04–A07、A15、A20、C03、C06。

### WP2：独立原生 preset 与工具

**建议所有权：**`src/presets/composition.ts`、`src/host/delegate.ts`、原生工具与生命周期测试。

1. 用真实 `plugins` 组合生成三个 lead preset 和最小 worker；记录从固定 standard 采用的能力及所有可达委派入口。worker 默认无继续创建团队的工具能力。
2. 注册 `team_delegate(role, task, description?, name?)` 与只读 `team_routes`。工具通过正常执行管道，调用公共 `startActivation`；执行 backend 为 `spawn`，LLM 路线在 `agentOptions`。
3. 实现父会话归属、原生权限、深度、取消、完成通知和受控继续。准入接口接到 WP5；在其完成前只声明实际已有的控制层级。
4. 保留 `dispatchId` 与真实 activation/session 身份，区分“已接纳”“任务完成”“验收通过”“用量结清”“资源释放”。模型升级前传递现有 diff 和检查点。

**交付：**独立模式安装 spike、权限反例、取消及回执测试、可达入口图。关联 A01、A03、A11–A12、A18、C09。

### WP2A：Agency 参数桥与执行适配

**建议所有权：**`src/adapters/agency/*`；需要上游改动时提交范围明确的 patch/兼容 fork，附固定 commit 和 diff。桥接 API 属本项目新增接口。

1. 覆盖 `summon_expert`、`summon_experts`、`summon_expert_team`；使用真实 expert slug，将决策映射为 `provider/model/reasoning_effort/member_models`。
2. 保留现有合并规则与全体预检。成员显式提供 pair 任一字段时独立验证完整 pair；禁止拼接不同提供方的半边路线。团队默认自身非法、未知专家和重复覆盖必须在建任务板或成员前失败。
3. 参数建议桥标记为 L1；强制执行需 L2 正式工具派发或上游创建 adapter。验证目标工具在当前合法工具集合中可用、scope/guard/日志/取消贯通；原工具直调路径仍可用时共享准入。严禁以直接 `.execute()` 代替目标权限链。
4. 根据实际 engine 处理普通专家与原生常驻团队。稳定 teamId/expertSlug 命中既有 continuable 成员后先保留原有运行态检查：`liveStatus === 'running'` 时明确拒绝该成员的重复召唤，并在其新任务创建前失败；通过检查的可复用成员才调用 sendMessage。实际复用沿用既有路线并返回 retained route；本轮 `member_models` 的新配置只说明后续新建意图。整队中其他成员已经开始时按部分成功处理，不承诺运行中成员自动排队。
5. 接 WP5 的整队原子预约或受验证的成员级生命周期调度。原生模式的启动确认完成后继续跟踪真实任务；执行池并发 4 的实现事实与 4/3/2 活跃总限额分别验收。

**交付：**三入口映射、创建/复用回执、拒绝／取消证据、原始入口覆盖矩阵。关联 A03–A07、A11–A18、C02、C05–C09。

### WP2T：Team Presets 创建前适配

**建议所有权：**`src/adapters/team-presets/*` 及固定 upstream patch；路由服务契约由 WP1 统一管理。

1. 在固定 `src/application.ts` 取得成员 route 后、现有 route 校验与 `members.prepare()` 前调用共享服务。保留 member target、fresh/fork、persona、工具策略、Skills、成员身份及原生 alias。
2. 将最终 route 写入原有 durable snapshot；`configuredRoute` 和首次请求须与同一决策一致。额外决策字段保存在本项目记录；扩展上游 snapshot 时实现显式版本迁移。
3. 恢复继续采用冻结 route。新档位影响后续新代成员；已有成员显式重新配置作为独立操作记录，首版可以仅支持新会话重建。禁止逐任务写共享 Team Settings。
4. 保留 `spawn_team_member` 为团队创建入口；`team_routes` 可作为只读咨询。新增执行工具要纳入原严格工具策略、深度和预算控制。
5. captain 根模型和单成员根角色入口分别处理。创建前 adapter 为正式支持路径；额外 `agent/created` 覆盖只可作为单独 opt-in 的受限兼容实验，并显示覆盖范围。

**交付：**最小上游改动、四份一致性证据、并发会话隔离、崩溃恢复与权限测试。关联 A03、A07、A09、A11–A12、A17–A18、C02–C04、C06、C09–C10。

### WP3：真实设置页与配置归属

**建议所有权：**`src/client/*`、UI 测试及文案；跨 owner 的 host mutation 协议与 WP1/WP4 联合评审。

1. 注册真实 `settings.section`；使用 `ctx.configForms.get(namespace)` 和实际配置 owner 的 profile entry ID。
2. 完成三档、模型绑定、角色、fixed/inherit/policy、Host 路由许可、预算/用量和诊断界面；保存 namespace 内原子 mutation 和 expectedRevision。
3. Host 许可与团队策略分别保存，保留其他路由；部分失败保持未就绪。逐任务决策留在会话与成员快照。
4. 显示期望/实际模型、已提交的下一步根模型、resident retained route、目录时间、真实 efforts、未知用量、决策覆盖与计账覆盖。
5. 完成中英文本、键盘可操作性、字段错误、两个编辑者冲突、provider 禁用和恢复默认的验证。headless 配置入口独立可用。

**交付：**Web/Desktop 真实保存录像或截图、冲突记录、可访问性结果、headless 配置样例。关联 A01–A02、A05、A07、A10、A20–A21、C03、C10。

### WP4：根模型、切档和继续语义

**建议所有权：**`src/host/session-policy.ts`、来源标记与生命周期测试。

1. 实现用户显式选择 > 恢复持久选择 > 新会话档位默认 > Host 默认的优先级；覆盖创建时已选 preset、空白 standard→economy、空白 quality→economy。
2. 单会话动作完成会话归属、能力及图像接纳串行校验后调用 `agent.model.select`；全局默认只在显式全局动作更新。`session.selectModel` 的 saveSelection 副作用须纳入测试。
3. 首轮后用自有 session policy 事件切档。记录之后才开始准备的 step 使用新模型；已捕获的 step 保持其路线。不得在 pre-step 或 llm/stream 偷换已准备路线。
4. 明确 new/resident/reuse/resume/fork/clear/compact 分支；对第三方已有成员显示其实际保留路线，恢复保持原插件 durable 语义。单成员根角色入口单独验收。

**交付：**根选择来源记录、串行时序测试、恢复/复用证据和显式迁移边界。关联 A08–A10、A17、C04–C05、C10。

### WP5：全树预算、计量与共享并发

**建议所有权：**`budget-ledger.ts`、`telemetry.ts`、准入状态机、故障注入和压力测试。所有 adapter 使用同一个 root 预算所有者。

1. 建立稳定 request/attempt 身份映射，依据真实 DSH 事件核验；流式与 final usage 替换同一 attempt 样本，各 retry 分别计入。保存原始脱敏 usage、归一化口径、costModelVersion 和实际权重。
2. 实现原子预算预约与幂等结算，创建/接纳/在途/结算/未知分别持久化。**错误或取消仍按已知真实 usage 结算；缺失项保持 unknown。**启动前确认无请求时可释放未用预算；已发请求的成本始终保留。
3. 将并发槽位、预算占用、任务结果验收分开管理。starting/resident/stopping 计入活跃上限；resident 复用不重复创建名额，停留成员继续占用应计名额。并发槽位按确认终态及实际资源释放；unknown 用量保守占用预算直到对账。
4. 4/3/2 采用原子占位；Host 原生 ActivationPool 保持最终门禁。整队启动前预约和部分失败释放有一致协议。维护性元数据恢复未执行工作时单独处理；容量查询只作展示。
5. 区分委派、step 和 request 准入。`agent/pre-step` 无法独立覆盖同 step retry/辅助调用；按真实 dispatch 的 `llm/stream` 覆盖进行观测和准入。记录每条路径的决策、计账、阻断能力。
6. 覆盖 root、两种插件新建及复用成员、审查、retry、汇总和可归因 compaction。外部 CLI/私有 SDK 路径显示范围外；预算不足的已领取工作保留 blocked/可续办状态。
7. 重启先恢复账本并查询原生身份，unknown 保持保守状态；检查点续办避免自动重放写入。账本完整性与调用结果成功分别报告。

**交付：**状态机、全入口覆盖图、并发压力/崩溃恢复日志、usage 对账、公开预算承诺层级。关联 A11、A13–A17、C05、C07–C09。

### WP6：联合运行、平台验收与校准

**建议所有权：**集成测试、固定任务包、证据索引；独立 reviewer 审查权限、生命周期与最终 diff。

1. 按验收矩阵执行 build/unit/host/UI/live/recovery/stress/platform 分层测试。合成 provider 可证明逻辑，真实首请求需使用实际 provider。每个执行记录带命令、exit code、版本、时间和日志路径。
2. 先独立验证两种第三方插件，再验证 Team Presets 主持、Agency 按需顾问的高级组合；共享模型服务、预算及作用域，识别提示词和新工具递归边界。
3. 固定任务包采用同质量门槛；记录完成率、AU、时间、返工、unknown 比例及样本不确定性。未完成任务计入结果；规划的严格排序与真实消耗排序分别报告。
4. 覆盖所声明 Windows/Linux 与 headless、Web/Desktop profile。在线凭据不可用时将相关项标为 blocked，附缺失条件；禁止用离线成绩填充在线通过。

**交付：**32 项结果、失败修复记录、在线模型证据、任务包报告、平台支持声明。所有必需项待实测完成。

### WP7：打包发布与交接

**建议所有权：**发布 bundle、README、CREDITS、安装/迁移/回滚说明和证据清单。

1. 从干净检出及锁文件构建，安装到声明支持环境；验证设置、根/child 请求、卸载/reload/dispose 和回滚。
2. 公开实际测试过的宿主、插件、provider owner、平台与 profile；区分独立模式、L1 参数建议、正式 adapter 和高级组合。
3. 交付源代码、lockfile、可安装包、脱敏配置、license、source-lock、测试/校准报告以及未覆盖路径。文件哈希与构建 commit 互相关联。
4. 用 PR 模板说明具体行为、验证及剩余边界；发布/部署操作沿用用户已经授权的范围。完成代码和可审查产物后再处理需要外部发布授权的最终动作。

**交付：**可重现产物与审阅记录。关联全部验收，特别是 A01、A18、A21–A22、C01。

开发分派建议：WP0 的源码定位与检查执行交 low；WP1/2/2A/2T/3/5 的单模块实现与反例测试交 high；WP4 跨模块设计及共享 schema 由 max 主导；WP6 的独立 review 交 high、已确定测试命令交 low；WP7 由 max 集成，low 整理证据和文档。共享根文件和依赖锁始终由 max 串行维护。

## 4. 进度、证据和完成定义

复制 [PROGRESS.template.md](PROGRESS.template.md)、[PR.template.md](PR.template.md)、[EVIDENCE.template.json](EVIDENCE.template.json) 到实施项目的运行记录位置。模板中的 `null` 和 `not-run` 表示未获取结果，执行后填真实值；所有 JSON 键均为本项目证据格式，不能当作 DSH、Agency 或 Team Presets 官方 schema。

原 [离线验证记录](../offline-template/VALIDATION.md) 记载 11 项纯逻辑测试通过及 demo 算术结果。它支持复用参考算法，生产工作的起始状态仍为待实施。完成工作包需要实现 diff、对应测试和可定位证据；完成 v0.2 兼容范围需要 A01–A22、C01–C10 全部形成明确结论，并使发布声明严格匹配实际通过的范围。
