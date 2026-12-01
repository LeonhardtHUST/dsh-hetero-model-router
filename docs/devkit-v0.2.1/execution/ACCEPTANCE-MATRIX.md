# v0.2 完整验收矩阵

初始状态：**A01–A22 与 C01–C10 共 32 项，全部待实施，生产验收 0 项已通过。** A 编号对应 [工程计划 §13](../docs/DSH-Heterogeneous-Team-Engineering-Plan.md)；C01–C10 依次对应 [兼容补充 §9](../docs/DSH-Team-Plugin-Compatibility-Addendum.md) 的第 1–10 项。补充文档来源索引中的 A01 等是源码证据编号，填写结果时使用本文件的验收命名空间以避免混淆。

## 1. 验证层级与证据规则

| 层级 | 执行对象 | 可证明的范围 |
|---|---|---|
| B 构建 | 固定 lockfile、host/client 类型检查、bundle | 代码可编译、打包和解析 |
| U 单元 | 纯策略、schema、AU、状态机 | 合成输入下的逻辑，不代表在线能力 |
| H Host 集成 | 固定真实 DSH；可控 fixture provider | 注册、工具链、持久化、权限、生命周期 |
| L 在线 | 实际账号 provider 与精确模型 | 首请求真实 provider/model/effort 及实际 usage |
| R 恢复 | 退出/崩溃/reload、resident/reuse | 身份、快照、账本与可续办语义 |
| S 并发/故障 | 竞争创建、取消、断线、预算变化 | 原子性、占位释放、未知状态和覆盖边界 |
| UI 客户端 | 实际 Web/Desktop 配置页面 | 保存、revision、反馈、可访问性 |
| P 平台 | 声明支持的 Windows/Linux/headless | 安装及工具组合可用性 |

测试日志需记录真实命令和退出码，采用独立的 fixture/live 标记。每个线上模型证据保存精确 provider/model/effort、owner、目录时间和请求关联；roster 显示名称只作辅助。敏感凭据、登录 token、未经必要脱敏的用户内容不得进入公开证据包。

## 2. 原 22 项验收

| ID | 原始场景与完整必须结果 | 增补执行要点／最低证据 | 层级 | 工作包 | 状态 |
|---|---|---|---|---|---|
| A01 | 干净支持版本安装；三个 preset 与设置页面可见，依赖/owner 诊断正确。 | 从干净检出和锁文件构建；记录安装、实际加载、preset 列表、设置截图及单一 Codex owner；manifest 通过单列。 | B/H/UI/P | WP0/2/3/7 | 待实施 |
| A02 | 用户别名 DeepSeek flash；实际派发使用经解析的精确模型 ID。 | 别名保留；provider 为 `dsh-opencode-go`；候选 `deepseek-v4.1-flash` 与实际解析 ID 分列。目录缺失/歧义保持 unresolved。保存→解析→请求证据贯通。 | U/UI/L | WP0/1/3 | 待实施 |
| A03 | 可用 Codex 与 Flash；每个 child 的 request/header 证实实际 provider/model/effort。 | 真实验证 `openai-codex/gpt-6.1-sol` 与解析后的 Flash；覆盖独立工具、Agency 新建、Team Presets 新建。实际组合每个被创建成员均可关联 route；精确 effort 来自真实能力。 | H/L | WP0/2/2A/2T | 待实施 |
| A04 | Host 选模关闭/空列表/非法列表；沿用官方限制并返回区分明确的错误。 | 关闭或 service 未挂载时仅父路由；启用空、重复、非法 allowlist 明确拒绝；底层 startActivation 不能代替适配器授权检查。 | U/H/S | WP1/2/2A/2T | 待实施 |
| A05 | Flash 配置 medium、缺失 max；在请求前依据实际能力拒绝。 | 以目标模型真实 efforts 为准；synthetic 测试与真实目录证据分开。provider 若公布能力不同，保存目录证据并按真实不支持项构造反例；三档配置保留就绪/失败状态。 | U/H/UI/L | WP0/1/3 | 待实施 |
| A06 | 显式 pair 但 effort 未传；验证官方默认语义；三档正式路径始终传完整 effort。 | 分入口断言：官方 subagent 工具显式 pair 省略 effort 会清除旧 effort；Agency 新建同 route+省略属性可能继承父 effort，改变 route+省略时底层清除父 effort；Team snapshot 经 model.select 省略 effort 使用目标默认。分别记录 requested/effective；policy 模式始终显式三字段，fixed/inherit 迁移保持来源语义。 | U/H/L | WP1/2/2A/2T | 待实施 |
| A07 | 同步与异步配置更新；两个并发编辑通过 revision 正确冲突；派发复读 Host policy。 | 本项目 revision、Host 授权、provider/backend 身份各自复查。异步预检中撤销授权/卸载 provider/切档；失败回收未用预约，最多一次重新规划。 | U/H/UI/S | WP1/2A/2T/3/5 | 待实施 |
| A08 | preset 首轮后切档；更新 session policy；避免触发 agent-preset/locked。 | preset 组合保持已锁定语义，切档产生本项目 policy 事件；后续新建采用新档位。已准备 step 和既有成员保持其快照/实际路线。 | H/UI | WP4 | 待实施 |
| A09 | 根模型初始化与恢复；显式选择优先；覆盖 standard 空白会话→economy、quality 空白会话→economy；恢复后保持已选路线，首次请求可证实。 | 另测创建时选 preset、已显式选模的空白会话、clear/compact、来源不明入口。只替换可证明属于插件默认的选择；捕获 root 首请求与来源标记。 | H/L/R/UI | WP0/4 | 待实施 |
| A10 | 设置单会话档位；不意外调用全局 saveSelection；全局默认的显式动作另验。 | 对比 profile 前后快照；服务端验证会话归属、能力和图像接纳串行性。通过本项目动作使用 agent.model.select；保持其他会话默认。 | H/UI/S | WP3/4 | 待实施 |
| A11 | 受管理路径预算；检查 spawn/fork/workflow/其他工具创建路径；覆盖范围可证实。 | 提交 root、两个第三方原始/适配入口、复用成员、retry、compaction、外部 runtime 的路径图；分别列决策、计账和准入覆盖。只在已覆盖边界内作预算承诺。 | H/L/S | WP2/2A/2T/5 | 待实施 |
| A12 | 原生权限拒绝；child 边界保持；换模型不会扩大权限。 | parent/member 严格工具策略、sandbox/approval 与嵌套 PTC 各设拒绝反例；包装入口和新 team_delegate 均不能扩大原生授权。 | H/S | WP2/2A/2T | 待实施 |
| A13 | 两个任务同时预约；根预算原子准入；避免同一余额重复发放。 | 同 root 跨编排器突发预约、整队预约、部分创建失败；并发限额和 AU 余额独立检查。记录原子决定与唯一 reservation。 | U/H/S | WP5 | 待实施 |
| A14 | stream usage + final + retry；同一 attempt 替换样本；不同 attempt 分别计量。 | 真实身份映射与事件顺序、重复回放、流中断及 final 更新；同一步 retry 也计入。保存原始脱敏 usage 与归一化结果。 | U/H/L/R | WP5 | 待实施 |
| A15 | reasoning 和缓存；output 已含 reasoning；三类输入互斥；无重复计算。 | raw provider 只归一化一次；DSH TokenUsage 直接按互斥口径使用；actual AU 不乘 effort，不再次累加 reasoning/totalTokens。保存成本版本与实际系数。 | U/H/L | WP1/5 | 待实施 |
| A16 | 缺 usage、取消与断线；unknown 持久化，完整率准确；已发出的调用保留。 | 已知 usage 在成功、失败、取消状态均结算；未知字段为 null/unknown 而非 0。展示已知小计、完整率和未知预算占用，保留真实 attempt。 | U/H/L/R/S | WP5 | 待实施 |
| A17 | 重启/失联/先写后失败；恢复预约，阻止自动重放写任务；提供检查点。 | 启动前、启动后、计量前、结算前分别注入故障。查询原生身份；账本未知保持保守占用；已领取被预算阻断的工作显示 blocked，可显式续办。 | H/R/S | WP4/5 | 待实施 |
| A18 | 卸载/reload/dispose；工具、监听器、设置注册按 owner 清理；无双重注册。 | 热重载/卸载与在途任务竞争；provider owner、adapter wrapper、UI、审计 listener 清理正确；历史记录可读。 | H/R/UI | WP2/2A/2T/7 | 待实施 |
| A19 | 固定任务包三档对照；同质量门槛，报告完成率、AU、时间、返工与置信度。 | 冻结任务与验收门槛、模型/effort/成本版本、样本量和时间；未完成计入结果，报告 unknown 比例和偏差。规划降序与实测排序分别陈述。 | L | WP6 | 待实施 |
| A20 | 修改模型/权重；重算三档；失序配置显示明确状态或保存为自定义。 | 同一固定 workload 下重算；默认先验 614/291.25/136 只作算术基准。模型改绑保持成本参考身份，成本口径变化创建新版本。 | U/UI | WP1/3 | 待实施 |
| A21 | Headless；无客户端依赖也能读配置、解析路由并完成受控调用。 | 清除 UI 依赖后运行实际配置、Host 授权、route、真实请求、usage 与错误诊断闭环；保存命令和环境。 | B/H/L/P | WP3/6/7 | 待实施 |
| A22 | Windows/Linux；对所声明平台验证 shell/tool 组合，避免平台包假设。 | 各支持平台干净安装/构建/核心调用；记录工具路径、shell、进程取消、重启恢复。未测平台在发布矩阵明确待验证。 | B/H/R/P | WP0/6/7 | 待实施 |

## 3. 兼容补充 10 项验收

| ID | 补充 §9 原项目与完整必须结果 | 增补执行要点／最低证据 | 层级 | 工作包 | 状态 |
|---|---|---|---|---|---|
| C01 | 第1项，真实版本加载：同一受测宿主加载两个固定版本；验证 manifest 门槛、依赖解析及 scope 服务齐备。 | 分别记录版本谓词结果和实际加载。DSH `0.2.3-alpha.3`、Team `0.3.6`、Agency `1.4.1`；先独立 profile，再联合 profile。 | B/H/P | WP0/6/7 | 待实施 |
| C02 | 第2项，首次请求证据：决策 route、成员快照、model/selection、首个 request/header.config 一致；roster 标签仅作显示参考。 | Team configuredRoute 同时检查；Agency 决策关联每位新成员。policy 路径三字段一致；fixed/inherit 省略字段按 A06 分入口语义解释，requested/effective 分列。有效字段以原始运行事件为准，保存提取值及原记录路径。 | H/L | WP2A/2T/6 | 待实施 |
| C03 | 第3项，静态与策略绑定：fixed 保留明确模型，inherit 保留父级语义，policy 执行三档；并发会话之间无逐任务全局设置污染。 | 旧配置迁移、同 Team 不同 root/档位、明确用户 binding 与模型提出 override 分开；两者都满足 Host 授权。 | U/H/UI/S | WP1/2A/2T/3 | 待实施 |
| C04 | 第4项，Team 恢复：进程重启后成员恢复冻结 route、persona、工具权限与 Skills；新档位作用于新建路径。 | 确认 intent/已绑定 child/失败 snapshot 分支；恢复不被无关 agent/created 路由覆盖。snapshot 扩展执行迁移；损坏身份应明确失败。 | H/R | WP2T/4 | 待实施 |
| C05 | 第5项，Agency 创建与复用：新建成员应用 member_models；复用时报告实际 retained route；升级请求不误报成功换模。 | 普通和 native engine 分测。既有 continuable 成员 `liveStatus === 'running'` 时重复召唤明确失败，该成员不建新任务；通过运行态检查后才 sendMessage。终态后可复用调用保持原 route，期望/实际并列；同批其他成员按部分成功处理，不承诺自动排队。需要迁移时走显式方案。 | H/L/R/S | WP2A/4/5 | 待实施 |
| C06 | 第6项，Host allowlist 与能力：未授权 route、未知 ID、非法 effort 在创建前失败；注册表或策略 revision 变化触发重新检查。 | Agency 现有预检保留；Team 创建前补共享许可检查。禁用、空/非法列表、校验中撤权、backend 热替换及 abort 逐项测试。 | U/H/S | WP1/2A/2T | 待实施 |
| C07 | 第7项，工具管道：wrapper 原调用与内层召唤均可审计，scope/guard 保留；隐藏的工具无法通过直接调用实现绕过；native 返回启动确认后继续等待实际任务完成。 | 验证 root-direct 与 PTC-only 可见性边界；禁用原工具后 wrapper 同样拒绝；参数不在 pre-execute/execute 中改写。取消贯通、原入口预算共享。 | H/L/S | WP2A/5 | 待实施 |
| C08 | 第8项，全树并发与预算：各档遵守 4/3/2 活跃上限；starting/resident/stopping 与复用成员名额正确；启动前失败可释放预约；启动后确认终态释放并发槽位，已知 usage 结算 AU，未知 usage 待对账并保守占用预算；维护性无工作恢复另处理。 | 共同 root 下多编排器和嵌套子调用竞争；原生池与插件较低限额均原子。resident 复用不重复计人数；任务结果、并发释放、预算结算独立。错误/取消有实际 usage 时也结算。 | U/H/L/R/S | WP2A/2T/5 | 待实施 |
| C09 | 第9项，递归与多入口：Agency 子代理及 Team 成员无法通过新工具绕过深度或预算；原始召唤工具与兼容入口共享同一准入状态。 | 新工具名纳入实际严格策略；普通 subagent/fork/workflow、内层直接 startActivation、PTC 与原 summon 入口全部盘点；无法覆盖路径显示范围外。 | H/S | WP2/2A/2T/5 | 待实施 |
| C10 | 第10项，根入口与 UI：Captain 保留 Session 选择，单成员根会话入口单独核验；界面区分期望/实际模型、未接入入口、计账未知、版本未验证和常驻复用。 | 与 A09/A10 共用根选择证据；单会话切档的下一 step 边界、member-root 应用与用户显式模型选择优先级明确。 | H/L/UI/R | WP3/4/6 | 待实施 |

## 4. 交叉门槛与覆盖合并

同一运行证据可以同时支持多项验收，各 ID 仍分别登记结论。合并测试不得遗漏原要求：

- 路由：A02–A07 + C02–C03/C06，覆盖别名、完整 pair、逐模型 effort、Host 政策和竞态。
- 会话：A08–A10/A17 + C04–C05/C10，区分根模型、后续新建、已有 resident、继续与恢复。
- 权限与调用链：A11–A12/A18 + C07/C09，覆盖原始入口、适配入口、嵌套工具和释放。
- 预算与计量：A13–A17 + C08，分别验证原子预算、活跃容量、真实 usage、unknown 和任务结果。
- 发布与效果：A01/A19–A22 + C01，覆盖实际加载、平台、可重现构建和真实任务。

每个正式支持 profile 均执行类型检查、构建、安装 smoke 和最小 root/child 请求。每个正式声明的第三方组合均具备首请求、取消、恢复和并发证据。支持等级仅参数建议桥时，发布材料明确标记 L1；全树强制预算必须有 request 准入覆盖证据，只有 pre-step 时标记 step 级控制。

## 5. 历史离线参考与本轮产品验收分离

[原离线 VALIDATION.md](../offline-template/VALIDATION.md) 记载 Node.js v24.22.3 下 `node demo.mjs` 成功、`node --test policy.test.mjs` 11 项通过，三档规划值为 614 / 291.25 / 136。该记录来自先前交付，使用合成能力目录。

后续在 `offline-template/` 重跑上述命令时，将结果标记为 reference-replay。原始记录或重跑结果都只支持离线算法；当前 32 项 production 验收保持待实施。真实模型 metadata、首请求、真实 usage 和恢复证据由后续实施获取。

结果状态采用 `not-run / running / passed / failed / blocked`。确需排除某种发布模式时，先明确缩小支持范围、给出依据，再记录其未覆盖状态；不得把未执行项填写为通过。缺少在线账号条件时保留 blocked 和具体解除条件，继续完成可执行的构建与离线工作。
