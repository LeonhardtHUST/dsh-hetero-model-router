# DSH 异构多模型协作团队预设插件：工程任务书
版本：0.1（设计稿）  
调研日期：2026-12-01，Asia/Shanghai  
建议项目名：`dsh-hetero-team-preset`  
交付状态：源码调研、工程计划与离线参考模板；生产插件的开发、安装和在线验收属于后续实施工作。

## 1. 目标与决策

为 DeepSeek Harness 提供三个可选的新会话 Agent Preset：**高质量、默认、经济**。主执行模型使用一个短而稳定的委派工具，把工作分派给 OpenAI Codex 与通过 `dsh-opencode-go` 提供的 DeepSeek flash；用户可在设置页面修改 provider、精确模型 ID、thinking effort、角色绑定和预算参数。

推荐实现：**官方 Agent Preset + 原生 in-process spawn + 插件自有角色路由器、设置页和消耗账本**。模型通信复用已安装的 LLM provider；消息、取消和子代理完成通知交由 DSH 原生 runtime。用户所说的“ChatGPT 模型”在本方案中指经 `openai-codex` provider 调用的 Codex 模型。

三项交付标准：

1. 主模型以 `team_delegate(role, task, ...)` 完成常见委派，实际 provider/model/effort 可追溯。
2. 设置页完成模型目录选择、逐模型 effort 校验、冲突处理和生效状态展示。
3. 在固定参考工作量和同一版校准参数下，三档**规划抽象消耗**满足高质量 > 默认 > 经济；实测显示全调用树用量、质量和偏差。

### 证据标记

- **F（源码事实）**：已读取固定提交的实现、类型或正式仓库文档。
- **D（设计决定）**：本任务书提出的插件行为、字段、工具和系数。
- **V（安装环境验收）**：需要在实际 DSH、provider、账号及模型目录中验证。

`team_delegate`、`team_routes`、`team/*` 事件和本文件的配置 schema 均为 **D**。它们是待实现接口。官方已有接口会明确标注 **F**。本次没有调用用户账号的在线模型目录或推理 API，模型可用性及效果保持 **V**。

## 2. 固定源码基线与适配策略

| 项目 | 已读取版本或提交 | 用途 |
|---|---|---|
| deepseek-ai/deepseek-harness | `0.2.3-alpha.3`，`841f76d3c51966375ebed9b25512ebce4ac02079` | preset、subagent、模型目录、设置与用量契约 |
| Duskriver/dsh-opencode-go | `0.5.3`，`9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798` | Flash provider 身份、动态模型目录、effort、设置与用量 |
| earendil-works/pi | `v1.3.0`，`71023aec1546d6d677a65669c5665c0927ce0dd0` | 固定 DSH lockfile 中 Codex provider 的目录与推理映射 |
| openai/codex | `83545f351497540aa2ca4dffecdbc204fc8c0eb6` | 上游 Codex 模型 ID 与 reasoning metadata |
| WSL043/dsh-codex-subscription | `3.2.36`，`ccdeabfea440ae745ed86f7998b6586ad696e796` | 可选 provider 的冲突与模型发现参考 |

DSH 提交时间为 2026-11-28 19:40:37 +08:00；OpenCode Go 提交时间为 2026-11-30 21:14:40 +08:00。以上是此次审阅快照，用户实际安装版本尚未读取。

**版本策略（D）：**第一条支持线使用上表固定 DSH 版本构建和测试。发布前检查对应 npm/安装包的实际依赖解析结果，锁定 lockfile 与模型目录证据。对其他 DSH 版本建立明确测试矩阵，通过后再扩展 engines/peerDependencies。上游 master 的后续状态只作为升级输入。

### 2.1 默认模型身份

| 逻辑槽位 | 默认 provider ID | 模型候选 | 证据强度与处理 |
|---|---|---|---|
| Codex | `openai-codex` | `gpt-6.1-sol` | 固定 pi-ai 1.3.0 生成目录中存在；实际账号可用性需 V |
| DeepSeek flash | `dsh-opencode-go` | `deepseek-v4.1-flash` | provider 仓库文档示例中存在；网关实际目录需 V |

保存用户输入的别名 `DeepSeek flash`，同时分开保存 `providerId`、`modelId`、`displayName`、`resolutionStatus`。解析时优先检查用户给定的精确 ID；对文档候选 `deepseek-v4.1-flash` 做明确、可见的绑定。候选缺失或多个候选同名时，设置页列出实际目录供选择，保持“尚未解析”状态。

`dsh-opencode-go` 是对外 provider ID；其 loader entry ID 是 `opencode-go`，内部 SDK provider ID 也可见 `opencode-go`。本插件派发使用对外 ID。[S01][S02]

OpenAI Codex 上游目录已列出 `gpt-6.2-sol`、`gpt-6.2-astra`、`gpt-6.1-terra`。固定 DSH lockfile 使用的 pi-ai 1.3.0 目录与它有差异，因此这些模型列为设置页中的可选升级候选，经过实际 provider 解析后启用。[S03][S04][S05]

### 2.2 已核实的关键接口

| F：源码事实 | D：工程含义 |
|---|---|
| Agent Preset 定义只有 id/name/description/order/plugins | 用显式公共组合工厂生成三个 preset；采用实际插件列表 |
| 原生子代理工具支持 modelSelection/modelDiscovery/agentOptions | 复用现成的逐调用选模与生命周期能力 |
| 模型面对的参数为 provider/model/reasoning_effort | 与内部 agentOptions 的 reasoningEffort 命名分开 |
| 显式 provider/model 省略 effort 会回到目标模型默认值 | 三档派发始终传完整的显式 effort |
| Host 选模关闭或未挂载时，显式选模仅允许父模型路由 | 路由器主动执行相同限制，提供可操作的诊断 |
| startActivation 本身不会替自定义工具执行 Host 选模白名单 | 在自定义工具中复读并检查 Host policy |
| 首次 turn 开始后 preset 组合锁定 | 会话内切档修改插件路由策略；新会话选择 preset 入口 |
| 当前 Settings 基于 volatile Config，落入 active profile patch | 使用官方 ConfigForm 与 revision 机制 |
| volatile schema 尚不足以产生完整自定义设置页面 | 交付实际 settings.section 客户端页面 |
| agent/request 阶段已固定模型路由 | 主模型选择通过 Agent model API 在后续 step 前记录 |
| 原生外部 subagent-codex 缺少 agentOptions 能力 | 团队使用 spawn 后端及 openai-codex LLM provider |
| DSH token usage 的输入与缓存字段互斥 | 统一按 DSH 归一化口径计量，保留未知状态 |

对应实现与类型见 [S06]–[S16]、[S22]–[S24]。

## 3. 产品范围

### 3.1 v1 必须完成

- 三个新会话 preset，中文名称为“高质量”“默认”“经济”，默认推荐“默认”。
- 一个稳定的委派入口 `team_delegate`，一个只读查询入口 `team_routes`。
- Codex 与 Flash 两个逻辑模型槽位；用户可以替换任何槽位的实际模型。
- 角色级路由、逐模型 effort 校验、有限升级、错误分类。
- Web/Desktop 的完整设置页；headless 提供经过验收的显式配置入口。
- 全树账本：主执行、子代理、复核、模型重试，以及能够归因的 compaction 调用。
- 有界并发、深度控制、原子预算预约、重启后的未知状态对账。
- 可回滚的配置变更、导出脱敏配置、恢复某一档默认。
- 源码证据清单、安装版本诊断、明确的兼容范围。

### 3.2 v1 的覆盖边界

模型登录和凭据由已安装 provider 管理。插件消费现存 route；同一 `openai-codex` route 只保留一个 adapter owner，重复注册会触发 DSH 的 `DUPLICATE_ADAPTER`。[S17]

v1 的可控调用树由自有 lead/worker composition 定义。外部 CLI、自建 SDK runtime、第三方工具私下发出的模型请求单列为“未覆盖消耗”；自由混装模式标明“受管理路径预算控制”。

模型能力优劣、实际完成质量、实际订阅额度消耗需要对照任务测量。初始路由分工是可校准的产品假设。

## 4. 架构

~~~mermaid
flowchart TD
  U["设置页与会话档位"] --> P["版本化配置"]
  L["主执行模型"] --> T["team_delegate"]
  P --> R["角色路由与预算准入"]
  T --> R
  R --> H["Host 授权与模型能力校验"]
  H --> S["DSH spawn activation"]
  S --> C["openai-codex"]
  S --> F["dsh-opencode-go"]
  S --> B["原生消息与完成通知"]
  B --> L
  S --> A["全树消耗账本"]
  L --> A
  A --> U
~~~

模块边界：

| 模块 | 职责 | 关键约束 |
|---|---|---|
| Preset composition | 生成三个 lead preset 及最小 worker preset | 明确插件列表；来源可追溯 |
| Catalog adapter | 查询 provider、model、effort、模态与容量 | exact resolve 为调用前最终依据 |
| Route policy | 角色、档位、能力和预算共同确定路由 | 自身逻辑无模型调用 |
| Delegate adapter | 正常注册工具并调用 startActivation | 原生通知、取消、深度及权限边界 |
| Config owner | volatile 字段、版本校验、迁移 | 使用官方持久化通道 |
| Session policy | 当前会话档位、根模型偏好与策略事件 | 独立于已锁定的 preset composition |
| Budget ledger | 预约、结算、未知状态、按树汇总 | 同一 root task 下原子且幂等 |
| Settings client | 目录选择、校验、比率、消耗与诊断 | 真实页面及可访问性 |
| Compatibility layer | 固定 API、类型、profile 与版本诊断 | 变更集中在适配层 |

### 4.1 Lead 与 worker 分离

Lead composition 包含必要的工程工具、指令、协作路由和集成职责。Worker composition 提供角色工作所需的最小工具集，接收确定的模型路由与任务上下文；默认不继续创建团队。

三个 lead preset 共用一份显式组合工厂。可参照固定版本 standard preset 摘取基础能力，并记录每个增删项。standard 中还包含 fork、workflow 等其他委派路径，预算封闭模式应审查所有可达的创建路径。[S18]

Preset schema 没有通用的 `extends: standard` 字段。模板与源码只使用已经核实的 schema。[S06]

## 5. 模型路由与协作协议

### 5.1 主执行模型面对的接口（D）

`team_delegate`：

~~~json
{
  "role": "builder",
  "task": "实现指定模块；遵守已给出的文件范围和验收条件。",
  "description": "实现模型目录校验",
  "name": "catalog-builder"
}
~~~

必填字段为 `role` 和 `task`；description 可由 task 的短标题补齐。v1 固定 `scout / builder / architect / reviewer` 四个角色。高级设置允许修改角色的模型、effort 与路由规则，模型面对的 schema 保持稳定；自定义角色扩展列入后续版本。

`team_routes` 无参数返回当前档位及四个角色的简表；传 role 时返回该角色的 provider、model、effort、授权状态和预算状态。模型完整目录按需读取，避免每轮注入冗长目录。

`team_delegate` 成功后返回：

~~~json
{
  "kind": "activation",
  "name": "catalog-builder",
  "dispatchId": "<插件生成>",
  "role": "builder",
  "policyRevision": 12,
  "route": {
    "provider": "dsh-opencode-go",
    "model": "deepseek-v4.1-flash",
    "reasoningEffort": "high"
  }
}
~~~

其中 `kind/name` 与原生启动回执保持一致；其余字段由本插件定义。回执表示子代理已被接纳，最终产出由 DSH managed completion notice 交付。[S08][S09]

### 5.2 默认角色分工（D）

| 角色 | 工作内容 | 升级证据 |
|---|---|---|
| scout | 定位源码、核对类型、提取约束、形成证据表 | 多文件事实冲突、契约不一致、关键证据缺失 |
| builder | 已明确契约的局部实现、修复、必要测试 | 两次不同尝试仍失败、影响跨模块不变量 |
| architect | 接口与状态机、并发、权限边界、方案取舍 | 保留 Codex 处理，困难任务提升 effort |
| reviewer | 根据验收条件检查最终 diff、边界与证据 | 关键风险、弱验证或与实现者结论冲突 |

普通事实检索尽量在一次 worker 会话完成。同类连续工作复用已可继续的子代理；上下文只携带必要文件、约束、接口和验收条件。

### 5.3 路由优先级（D）

1. 用户显式角色/模型配置和 Host 允许范围。
2. 必须能力：模态、上下文容量、工具支持、角色职责。
3. 验收门槛与风险证据。
4. 剩余预算、有效并发和可恢复状态。
5. 在满足前四项的候选中，按目标工作量份额偏差作选择。

配比是软目标。短任务、关键审查和升级可以偏离；记录原因。禁止为凑比例新增空任务、重复请求或机械分拆任务。

### 5.4 委派前的实际执行序列

1. 从 exec.agent 取得父 Agent；读取 rootTaskId、当前档位与配置 revision。
2. 读取插件启用路由，与 `ctx.subagentModelSelection.allowedRoutes()` 求交集。返回 undefined 时只允许父 Agent 当前精确路由；配置异常直接返回诊断。
3. 根据角色和任务约束得到完整 provider/model/reasoningEffort。
4. 使用 `ctx.llm.resolveModelInfo()` 取得精确能力，再用 `ctx.llm.resolveCallConfig()` 验证。
5. 在 root 预算所有者中原子建立 reservation；捕获 backend 身份。
6. 在 start 前分别复查 Host policy、插件 revision、backend 身份和 abort signal。变化则释放该 reservation，重新规划一次或返回配置变化。
7. 经 `ctx.subagents.startActivation` 启动 `provider: "spawn"`，传入父 Agent、任务内容、选定 worker preset、完整 agentOptions、深度限制与 `delivery: "parent"`。
8. 绑定 dispatchId、activationName、childSessionId 与 reservation。启动失败只回收未消耗的预约；已发出模型请求的消耗照常计入。
9. 由原生 lifecycle 管理完成通知；账本独立跟踪验收与结算。

`allowedRoutes()` 的授权、插件自有 revision 和 LLM adapter 生命周期是三个独立输入。仅校验其中一个 revision 不足以覆盖全部变化。[S08][S10][S11]

### 5.5 继续、重试与升级

模型切换的升级使用有限状态序列：`失败分类 → 检查已完成动作 → 继续/接管/复核 → 最多一次策略升级 → 记录结果`。

同模型 transient 传输重试优先复用 provider 的既有策略。本插件不会叠加无上限 retry。权限拒绝、模型缺失、effort 不支持、任务验证失败分别处理。

写入任务升级前携带文件范围、当前 diff、已完成命令、已知后台任务和验证结果。前一次 worker 已产生副作用时，以可恢复检查点继续。并行写入以不重叠文件范围分配；需要交叠时串行交接。工具返回的文件范围约定属于协作纪律，真实权限约束仍由 DSH sandbox/approval 控制。

## 6. 三档默认预设

基线采用同一个 Codex 型号 `gpt-6.1-sol`，便于单独观察配比和 effort 对消耗的影响。用户可换型，随后重新验证模型能力与消耗排序。Flash 三档 `low/high/max` 是预设意图，启用前必须在实际目录中确认。[S02][S04][S19]

| 配置 | 高质量 quality | 默认 default | 经济 economy |
|---|---|---|---|
| 新会话主执行默认 | Codex | Codex | Flash |
| Codex:Flash 基础工作量软目标 | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| scout | Flash | Flash | Flash |
| builder | Codex | Flash | Flash |
| architect | Codex | Codex | Codex |
| reviewer（普通任务） | Codex | Codex | Flash |
| 关键风险审查 | 独立 Codex 审查 | 独立 Codex 审查 | 升级 Codex 审查 |
| 插件最大活跃 child 数 | 4 | 3 | 2 |
| 默认委派深度 | 1 | 1 | 1 |

三档使用相同的正确性与验收标准。可选复核密度、首次路由、思考强度和并发度随档位变化。经济档遇到证据不足时升级；预算不足以完成同一验收标准时，状态显示“未完成/需要继续预算”。

并发上限仅约束活跃 child，并取插件上限与 Host 可用额度的较小者。并行能改变完成时间和峰值资源，调用总消耗由实际工作决定。

## 7. 抽象消耗模型

### 7.1 三种比率分别呈现

- **计划基础工作量份额**：路由前估算的任务工作量在两种模型之间如何分配。
- **实际调用次数/用量份额**：从真实请求和归一化 token 记录获得。
- **抽象消耗 AU 份额**：应用当前 costModelVersion 的权重后获得。

70:30 等属于第一项。它们不表示实际套餐额度占比。

### 7.2 基础工作量的冻结定义

每个计划节点在路由前产生 `baselineWorkEstimate`。**1 个 B 单位定义为固定参考配置下的 1 个 U**，其中 U 是本节后文定义的“每千加权 token 工作量”。AU v1 将参考配置固定为 `dsh-opencode-go/deepseek-v4.1-flash`、`low`；参考配置连同 token 权重保存在 costModelVersion 中，用户改绑模型槽位时仍保留这一参考身份。

估计来源优先采用同类任务在固定参考配置下的历史 U 中位数；首次使用采用以同一单位输出的可见启发式先验。任务开始后保存估值版本，执行后的 token 记录单独保存。下面的 k 定义为“某模型/effort 组合的预计 U 相对该参考配置的膨胀比”，因此规划 AU 与实测 AU 具有相同量纲。当前 k 与 B 均未经过在线校准，reservation 仍是带预测误差的预算估计。

下面示例令 **B=100**，覆盖整个预先计划的调用树：主执行、worker、计划中的审查、compaction 和重试余量。新增需求、未计划的重试与返工单列为增量开销。实际项目的 B 按计划节点求和，避免将一个短检索与一个大模块实现都当作“一次调用”。

### 7.3 规划公式与初始设计系数（D）

设 s 为 Codex 基础工作量份额，w 为模型权重，k 为对应模型/effort 组合相对固定参考配置的工作量膨胀先验：

\[
\widehat A
=B\left(s\,w_C k_C+(1-s)\,w_F k_F\right).
\]

初始 AU v1 系数如下，全部属于**插件设计先验**，用于建立可比较的预算标尺：

| 参数 | 初始值 |
|---|---:|
| Codex 模型权重 wC | 4 |
| Flash 模型权重 wF | 1 |
| Codex medium / high / xhigh 的 k | 1.15 / 1.50 / 2.00 |
| Flash low / high / max 的 k | 1.00 / 1.25 / 1.80 |

这些系数不来自官方额度倍率、API 价格或已完成 benchmark。设置页必须显示“未校准”，允许根据用户运行记录校准。

| 档位 | Codex 部分 | Flash 部分 | 合计规划 AU | 以默认档为 100 | 计划 AU 中 Codex 占比 |
|---|---:|---:|---:|---:|---:|
| 高质量 | 560 | 54 | **614** | **210.8** | 91.2% |
| 默认 | 210 | 81.25 | **291.25** | **100** | 72.1% |
| 经济 | 46 | 90 | **136** | **46.7** | 33.8% |

这给出所要求的高、中、低消耗配置。对实际任务的推广依赖工作量预测、真实请求及质量测量。

在当前份额和 effort 系数下：

\[
\widehat A_Q=140w_C+54w_F,\quad
\widehat A_D=52.5w_C+81.25w_F,\quad
\widehat A_E=11.5w_C+90w_F.
\]

两条排序条件分别为 wC/wF > 0.31143 和 wC/wF > 0.21342。当前比值为 4，满足排序。用户换型、改权重或 effort 后应重新计算；保存为内置三档配置时验证排序。失效的组合可保存为明确标注的自定义配置，界面展示重算结果。

### 7.4 实测 AU

DSH 归一化 TokenUsage 的 inputTokens 为未缓存输入，cacheReadTokens/cacheWriteTokens 与其互斥。此次核查的两个 adapter 都已把 reasoning 计入 outputTokens。[S22][S23][S24]

对一次请求 j，定义：

\[
U_j=\frac{I_j+0.1R_j+1.0W_j+4.0O_j}{1000},
\qquad
A_{\mathrm{observed}}=\sum_j w_{m_j}U_j.
\]

I、R、W、O 依次是未缓存输入、缓存读、缓存写和总输出。0.1/1.0/4.0 也是 AU v1 的设计权重。实测公式已经使用实际输出长度，因此**effort 乘数只用于规划预测**；reasoningTokens 用于分解展示。

每条记录保留原始 provider usage 和归一化 usage。已使用 DSH TokenUsage 时直接采用其互斥口径；采集 raw provider usage 时由对应 adapter 做一次归一化。缓存字段未返回时标记 unknown，展示已知小计、完整率和未知项；具有权威总量或 provider 语义证明时才可补全。

失败或取消调用可能已产生服务消耗，缺少 usage 时保持未知。真实套餐用量、provider 金额、AU 分开显示。OpenCode Go 的官方 CSV 可能包含同账号其他客户端请求，不能直接分摊给本团队。[S25]

### 7.5 账本与预算准入

建议新增以下字段：

`rootTaskId, sessionId, parentSessionId, dispatchId, activationName, attemptId, role, presetTier, policyRevision, costModelVersion, provider, model, requestedEffort, effectiveEffort, usage, usageCompleteness, predictedAU, observedAU, status, timestamp`。

用原生日志中可恢复的 session/turn/step/attempt 身份构建稳定去重键，核对 adapter/retry 的事件语义。流式 usage 与最终 usage 是同一 attempt 的替换样本，retry 是另一笔可能计费的 attempt；复用官方 token-meter 的折叠语义。[S26]

预约状态：`reserved → admitted → in_flight → settled`，以及 `cancelled_before_dispatch / usage_unknown`。结果验收另记 `pending / passed / failed`。子代理结束、消耗结算、结果验收、资源释放分别记录。

预算承诺分层：

1. 委派级：余额不足时拒绝新的昂贵委派或选择已授权的较低消耗候选。
2. 请求级：在已验证的原生调用树中，达到阈值后停止准入新的模型请求；明确允许在途请求结束及其尾部消耗。
3. provider 套餐级：只有取得权威计量及控制接口后才可提出额度绝对上限承诺。

`maxTokens` 约束单次输出；多步 worker 的总消耗仍由账本控制。若需要请求级预算闸门，要把该行为作为单独里程碑，并测试重试、compaction、待恢复会话等路径。

实施时区分两个接缝：`agent/pre-step` 可拒绝准备中的新 step；同一步内的模型 retry 以及辅助 LLM 调用还需要覆盖实际 adapter dispatch 的 `llm/stream` 路径。单个 pre-step listener 只能承诺 step 级准入。被拒绝步骤中已领取的 inbox 工作须记录为 blocked 并提供明确的续办操作，避免把拒绝当作任务已完成。[S31]

### 7.6 校准与比较

以固定任务包比较三档，同时报告通过率、验证失败数、返工次数、完成时长、总 AU 和未知用量比例。先记录同任务类别的 effort 膨胀比，再更新 k；所有结果带模型 ID、provider owner、版本、时间、样本量和置信区间。

建议首轮采用 12–20 个覆盖真实工作的任务，分为源码定位、局部实现、跨模块改动、并发/权限审查四类。先用少量任务定位配置错误，再按成对任务和相近时间窗口扩大样本。任务数量属于实验规划，在线推理成本在实施环境另行记账。

质量门槛一致；预算耗尽产生的未完成任务仍纳入失败/未完成率。

## 8. 设置页面与交互

必须交付真实 `settings.section` 页面。Host 使用 volatile Config，Client 使用 `ctx.configForms.get(namespace)` 的 snapshot/subscribe/mutate/set/unset；namespace 是该配置 owner 的 profile entry ID。[S12][S13][S14]

页面分区：

| 分区 | 用户可以做什么 | 必须显示 |
|---|---|---|
| 三档卡片 | 选择默认档；打开本会话档位设置 | 主模型、工作量目标、effort、规划 AU、校准状态 |
| 模型绑定 | 搜索 provider 和模型，手动输入精确 ID并解析 | 精确 ID、显示名、可用性、目录更新时间 |
| 角色路由 | 为四个角色选择逻辑槽位或显式模型 | 当前档位 effort、能力校验、实际生效路由 |
| Host 路由许可 | 查看并应用团队所需的精确路由 | 需要新增的路由、当前允许范围、冲突 |
| 预算与用量 | 改权重、预算、并发、查看历史 | 预测/实际/未知；次数比/工作量比/AU比分列 |
| 诊断与维护 | 导出脱敏配置、恢复某档默认、检查版本 | provider owner、依赖版本、能力与错误详情 |

交互规则：

- 模型变化后重新取得该模型的 efforts；旧 effort 未受支持时要求在真实选项中重选。
- `undefined`、`off` 和某个显式 effort 分开表示。toggle 型模型的 `high=On` 与多档 effort 的 high 在 UI 中分别描述。[S19]
- 同 namespace 的模型、effort、档位更新通过一次 mutate 提交，并带 expectedRevision。
- 模型目录校验、保存配置和 provider 可调用状态分别呈现；展示“校验中/可用/过期/缺失/只读/冲突”。
- Host 白名单与团队配置属于不同 owner，分别读取各自 revision。应用时保留无关路由；任何一步失败都保持团队未就绪状态，提供明确修复动作。
- 关闭 provider 或卸载插件后，路由及时进入不可用状态。新调用返回可操作错误，已有记录保留。
- 模型列表、effort 列表均可键盘访问；错误关联到具体字段。中文与英文至少各有一套文案。

## 9. 根模型默认、会话切档与恢复

### 9.1 根模型选择必须单独实现

Preset 注册只决定插件组合。根模型需要通过真正的 Agent model API 初始化。[S06][S15]

优先级固定为：

**用户显式选择 > 恢复会话的持久选择 > 新会话档位默认 > Host 通用默认。**

Web/Desktop 的新会话路径需覆盖两个入口：创建时已选定本插件 preset；已经预建的空白会话后来切换到本插件 preset。后一条路径发生重组与 `agent-preset/selected` 记录，可能不会再次触发 `agent/created`，因此要在公开的 preset/session 事件路径或插件显式新会话动作中处理。[S07][S32]

仅初始化本插件管理、尚无请求记录的新 root 会话。另存 `team/leader-default-applied` 等本项目来源标记，只有前一次选择确由插件默认初始化时，空白会话切档才可替换它；用户显式选择始终优先。校验后通过 `agent.model.select()` 记录选择。child 使用派发时的 agentOptions；恢复、clear/compact 的生命周期分支分别测试。对无法确定选择来源的入口，走显式配置入口，保留现有选择。

官方 `session.selectModel` 会在后台调用 `agentDefaultModel.saveSelection`，会影响 profile 的后续默认值。因此，本插件的“本会话切档”使用自己的受控会话动作，在服务端校验后调用 `agent.model.select`；只有用户显式选择“设为全局默认”才修改全局默认。该动作还必须复用或等价保留会话所有权、目录/effort 校验及图像接纳串行语义；直接按 sessionId 取得 Agent 后修改模型不足以完成适配。[S27]

该初始化行为是 P0 集成验收项：用实际首次 request/header 证明根模型正确。仅靠 persona 文本写“请使用 Flash/Codex”无法完成验收。

### 9.2 对话中切档

首次 turn 开始后实际 Agent Preset 锁定。[S07] 本插件记录自有 `team/policy-selection` 事件更新当前会话档位。下一次委派读取新的策略。

用户选择同时应用主执行模型时，服务端校验成功后立即记录 model.select；首次在该记录之后开始准备的 step 使用新选择，已经开始准备或正在执行的 step 保持其捕获值。UI 分别展示已提交的下一步模型与最近实际使用模型。已有 worker 持有启动时快照；再次继续该 worker 时，由显式接管/模型选择操作决定路线。

### 9.3 恢复语义

持久保存每次派发实际使用的 provider/model/effort、policyRevision 与 costModelVersion。宿主重启后先恢复账本，再确认原生 activation/session 状态。

未能确认的调用保持 usage_unknown 与保守预约，不自动重新执行写入任务。模型目录、preset 定义或 provider owner 已改变时显示兼容性诊断。已结束的 turn、已结束的 child、真实资源已释放分别认定，沿用 DSH 的生命周期证据。

## 10. 工程组织与模块清单

推荐 TypeScript ESM。DSH 的宿主扩展和客户端接口均为 TypeScript/JavaScript 体系，直接使用其公共类型有助于检查契约。

| 路径（拟议） | 责任 |
|---|---|
| src/host/index.ts | 注册服务、配置及生命周期 |
| src/host/config.ts | volatile schema、迁移和校验 |
| src/host/catalog.ts | runtime 模型及 effort 解析 |
| src/host/policy.ts | 纯路由、能力约束和配比决策 |
| src/host/delegate.ts | team_delegate 与官方 activation 适配 |
| src/host/session-policy.ts | 档位事件、根模型选择、恢复 |
| src/host/budget-ledger.ts | 预约、计量、幂等与未知状态 |
| src/host/telemetry.ts | DSH event/projector 归因 |
| src/client/index.tsx | settings.section 注册 |
| src/client/TeamSettings.tsx | 设置页面和冲突状态 |
| src/presets/composition.ts | lead/worker 公共组合 |
| cordis.patch.yml | 插件 bundle 安装入口 |
| docs/SOURCE-LOCK.md | 固定源码与接口证据 |
| docs/COMPATIBILITY.md | 验收版本、profile 与 provider owner |
| docs/COST-MODEL.md | AU 定义、先验、校准和统计口径 |
| README.md / CREDITS.md | 安装使用、来源及许可证 |
| goal.md / todo.md / AGENTS.md | 目标、工作包和协作边界 |

本次附带的离线模板只实现纯策略与算式参考。后续生产仓库需要将这些数据结构接入经过编译和集成验收的 DSH adapter。

## 11. 错误处理

| 类别 | 行为 | 重试/恢复 |
|---|---|---|
| provider 缺失或未就绪 | 返回 provider ID 与设置入口 | 用户完成 provider 配置后重验 |
| model ID 未解析 | 显示实际目录和已知候选 | 明确保存精确绑定 |
| effort 不支持 | 显示目标模型合法档位 | 按用户配置重选，记录变更 |
| Host route 未允许 | 显示所需精确路由 | 合并许可并复读验证 |
| 配置或 backend 变化 | 释放未启动预约 | 最多重新规划一次 |
| 并发已满 | 排队或返回当前容量 | 原生事件驱动唤醒 |
| transient 网络错误 | 采用 provider 已有重试策略 | 将所有真实 attempt 计入消耗 |
| 权限拒绝 | 返回父任务处理 | 通过已有授权机制解决 |
| 输出未通过验证 | 保存检查点和失败证据 | 有界提升 effort 或模型接管 |
| 预算不足 | 返回可用预算与未完成工作 | 用户加预算或缩小任务范围 |
| usage 缺失 | 已知小计 + unknown | 后续权威事件对账 |
| 重启后状态不明 | 保留可恢复状态 | 禁止自动重放副作用 |

新增插件错误码应使用统一 namespace，例如 `TEAM_MODEL_UNRESOLVED`、`TEAM_BUDGET_EXHAUSTED`。官方已定义的错误码通过 cause 结构保留；不要把本插件新码描述成官方已有接口。

## 12. 工作包、依赖与估时

以下为工程估算，默认一名熟悉 TypeScript 的工程师，另有并行研究/实现 agent；总量约 **10–15 人日**，兼容性问题和真实模型校准另留缓冲。

| 工作包 | 任务与产出 | 依赖 | 估时 | 完成门槛 |
|---|---|---|---:|---|
| WP0 源码与运行环境锁定 | 固定版本、provider owner、真实目录、capability snapshot、契约 spike | 无 | 1–1.5 日 | 两个模型均可精确解析；根模型与 child 首次路由有证据 |
| WP1 数据与纯策略 | 配置 schema、角色表、tier、AU、revision、迁移 | WP0 | 1 日 | 离线策略、排序及未知用量测试通过 |
| WP2 原生委派适配 | 两个工具、Host policy、spawn、worker preset、深度与取消 | WP0/WP1 | 1.5–2 日 | 原生生命周期与反旁路测试通过 |
| WP3 设置 UI | 实际设置页、模型选择、effort、冲突、诊断 | WP1，可与 WP2 并行 | 1.5–2 日 | Web/Desktop 真实编辑与保存闭环 |
| WP4 会话策略 | 新会话主模型、切档、恢复与配置快照 | WP2/WP3 | 1–1.5 日 | 显式选择优先；全局默认保持正确 |
| WP5 预算与计量 | 全树预约、attempt 去重、unknown、用量页 | WP2/WP4 | 2–3 日 | 并发与重启账本不漏记、不双算 |
| WP6 集成与校准 | 固定任务包、失败注入、headless、质量/成本对照 | WP2–WP5 | 1–2 日 | 达到下节验收条件并公开实测限制 |
| WP7 发布与交接 | 打包、文档、许可证、兼容矩阵、回滚 | WP6 | 0.5–1 日 | 干净环境安装/卸载/恢复验证通过 |

关键路径是 WP0 → WP2 → WP4 → WP5 → WP6。UI 可以并行推进；未通过核心契约验证时暂停复制大量界面与配置代码。

### 建议开发 agent 分工（D）

| 工作 | 初始候选 | 原因与边界 |
|---|---|---|
| 源码契约、生命周期、最终集成审查 | Codex high/xhigh | 聚焦高耦合约束；以源码与测试检验适配性 |
| 已明确接口的模块实现 | Flash high | 输入固定文件范围、真实类型和验收条件 |
| 文档索引、证据提取、表格整理 | Flash low | 单独核查关键引用，避免扩展任务范围 |
| 风险较低的 UI 局部实现 | Flash high 或用户选择的 Codex | 依据实际完成率与返工成本调整 |
| 并发账本、授权边界和升级接管 | Codex high，独立 reviewer | 实现与审查分离，重点看状态机与反例 |

这里的选型是工程起点。完成固定任务后，用质量与总消耗数据更新角色分配；不预设任何模型在所有任务上占优。

## 13. 验收矩阵

| ID | 场景 | 必须结果 |
|---|---|---|
| A01 | 干净支持版本安装 | 三个 preset 与设置页面可见，依赖/owner 诊断正确 |
| A02 | 用户别名 DeepSeek flash | 实际派发使用经解析的精确模型 ID |
| A03 | 可用 Codex 与 Flash | 每个 child 的 request/header 证实实际 provider/model/effort |
| A04 | Host 选模关闭/空列表/非法列表 | 沿用官方限制并返回区分明确的错误 |
| A05 | Flash 配置 medium、缺失 max | 在请求前依据实际能力拒绝 |
| A06 | 显式 pair 但 effort 未传 | 验证官方默认语义；三档正式路径始终传完整 effort |
| A07 | 同步与异步配置更新 | 两个并发编辑通过 revision 正确冲突；派发复读 Host policy |
| A08 | preset 首轮后切档 | 更新 session policy；避免触发 agent-preset/locked |
| A09 | 根模型初始化与恢复 | 显式选择优先；覆盖 standard 空白会话→economy、quality 空白会话→economy；恢复后保持已选路线，首次请求可证实 |
| A10 | 设置单会话档位 | 不意外调用全局 saveSelection；全局默认的显式动作另验 |
| A11 | 受管理路径预算 | 检查 spawn/fork/workflow/其他工具创建路径；覆盖范围可证实 |
| A12 | 原生权限拒绝 | child 边界保持；换模型不会扩大权限 |
| A13 | 两个任务同时预约 | 根预算原子准入；避免同一余额重复发放 |
| A14 | stream usage + final + retry | 同一 attempt 替换样本；不同 attempt 分别计量 |
| A15 | reasoning 和缓存 | output 已含 reasoning；三类输入互斥；无重复计算 |
| A16 | 缺 usage、取消与断线 | unknown 持久化，完整率准确；已发出的调用保留 |
| A17 | 重启/失联/先写后失败 | 恢复预约，阻止自动重放写任务；提供检查点 |
| A18 | 卸载/reload/dispose | 工具、监听器、设置注册按 owner 清理；无双重注册 |
| A19 | 固定任务包三档对照 | 同质量门槛，报告完成率、AU、时间、返工与置信度 |
| A20 | 修改模型/权重 | 重算三档；失序配置显示明确状态或保存为自定义 |
| A21 | Headless | 无客户端依赖也能读配置、解析路由并完成受控调用 |
| A22 | Windows/Linux | 对所声明平台验证 shell/tool 组合，避免平台包假设 |

离线 fixture 测试只证明逻辑行为。模型在线能力由真实 provider metadata 证明；执行效果由完成的真实任务证明；安装可用性由干净环境 smoke 证明。三类证据分别记录。

## 14. 发布顺序

1. **技术预览**：两个真实模型、一个默认档、原生 spawn 和完整路由证据跑通。
2. **设置预览**：三档、用户换型、effort 校验、根模型与 session policy 正常工作。
3. **计量预览**：全树 ledger、unknown、重试/恢复、用量页通过故障注入。
4. **v1 候选**：任务包完成、排序与质量报告齐全、兼容矩阵和回滚说明完整。

发布物包含可安装 bundle、源码、lockfile、source-lock、测试报告、校准报告、脱敏配置示例及 CREDITS。模板里的源码片段若复制到生产实现，应按来源许可证保留必要声明；优先通过公开包接口复用。

## 15. 当前可直接交给开发 agent 的执行要求

以 WP0 起步，读取 SOURCE-LOCK 并核对本地安装。建立 goal.md、todo.md、AGENTS.md，分配文件所有权。完成原生 root/child 路由 spike 后提交真实证据，再并行开展策略和 UI。

每个实现性主张需关联到真实源码或测试；每个新工具/字段需标明为本项目定义。模型 ID、provider ID、effort、preset schema 和设置持久化路径按固定源码核对。所有消费数字携带 costModelVersion、事实/先验/实测状态。集成者负责最终 diff、生命周期、权限和全树消耗闭环。

## 16. 源码证据索引

下列链接固定到已读取提交。此次研究同时使用实际 git checkout、npm 分发目录只读比对和仓库文档。移动分支仅用于发现资料，工程契约以固定提交为准。

[S01]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/contracts.ts#L7-L26
[S02]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/docs/advanced.en.md#L64-L71
[S03]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/pnpm-lock.yaml#L16393-L16395
[S04]: https://github.com/earendil-works/pi/blob/71023aec1546d6d677a65669c5665c0927ce0dd0/packages/ai/scripts/generate-models.ts#L3152-L3174
[S05]: https://github.com/openai/codex/blob/83545f351497540aa2ca4dffecdbc204fc8c0eb6/codex-rs/models-manager/models.json
[S06]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/preset/agent-preset-registry/src/definition.ts#L5-L10
[S07]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/preset/agent-preset-registry/src/index.ts#L368-L387
[S08]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/index.ts#L48-L106
[S09]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/index.ts#L287-L357
[S10]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/model-selection-settings.ts#L22-L69
[S11]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L883-L894
[S12]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/settings/settings/README.md#L12-L49
[S13]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/client/ui-settings/src/client/config-form-types.ts#L8-L74
[S14]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/client/ui-settings/src/client/contract/slots.ts#L67-L88
[S15]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent/src/runtime-types.ts#L27-L71
[S16]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent-codex/src/index.ts#L34-L69
[S17]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L419-L426
[S18]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/bundle/web-app/presets/standard.patch.yml
[S19]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/catalog.ts#L91-L239
[S20]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/adapter.ts#L178-L190
[S21]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/catalog.ts#L322-L410
[S22]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/types.ts#L174-L195
[S23]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm-pi-ai/src/stream.ts#L18-L31
[S24]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/conversion.ts#L782-L801
[S25]: https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/docs/usage-analytics.md#L5-L41
[S26]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/token-meter/README.md
[S27]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/api/session-controller/src/commands.ts#L161-L196
[S28]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/child-agent.ts#L219-L277
[S29]: https://github.com/earendil-works/pi/blob/71023aec1546d6d677a65669c5665c0927ce0dd0/packages/ai/scripts/generate-models.ts#L1084-L1102
[S30]: https://github.com/WSL043/dsh-codex-subscription/blob/ccdeabfea440ae745ed86f7998b6586ad696e796/src/index.js#L630-L646
[S31]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent-loop/src/agent.ts
[S32]: https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/api/session-controller/src/agent.ts#L213-L234

### 证据导航

| 编号 | 已核实内容 |
|---|---|
| [S01]–[S02] | Flash provider 身份与文档模型候选 |
| [S03]–[S05]、[S29] | DSH 依赖、Codex 模型目录与 effort 映射 |
| [S06]–[S07] | Preset schema、首轮后锁定 |
| [S08]–[S11] | 原生路由、activation、Host 白名单、effort 校验 |
| [S12]–[S14] | 设置持久化、ConfigForm、真实页面 slot |
| [S15]–[S18] | 主模型选择、Codex 外部后端、route owner、公共组合 |
| [S19]–[S21] | Flash 动态 reasoning、严格校验与模型目录 |
| [S22]–[S26] | 用量口径、reasoning、官方 CSV 与 token-meter |
| [S27]–[S30] | 全局默认副作用、child 权限、映射与可选 provider |
| [S31]–[S32] | step/请求预算边界、空白会话与创建入口 |

研究与起草使用了 AI 辅助；事实条目以固定源码为证据，设计与系数为本方案提出，在线质量/配额结论尚待安装环境测量。

