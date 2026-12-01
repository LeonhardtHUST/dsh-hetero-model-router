# 实施本插件时的模型配置与派发边界

本文件规定开发 `dsh-hetero-model-router` 的队伍。项目根目录固定为 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`；主模型为 `deepseek-v4.1-flash / max`，子智能体只使用同模型的 `low` 或 `high`，LLM provider 都为 `dsh-opencode-go`。

## 1. 开工绑定与真实宿主入口

在开发会话开始前，使用实际 DSH Session 模型选择功能绑定主模型完整三元组，并保存有效 route 证据。读取真实 provider 元数据，核实该模型支持 `max`、`low`、`high`；目录声明、解析结果和首请求分开记录。模型或 effort 缺失时保留诊断，主模型继续能独立完成的工作，受影响委派保持 blocked。

推荐把 [development-subagent-plugins.fragment.yml](../templates/development-subagent-plugins.fragment.yml) 的两个插件实例合并到**当前开发 Agent Preset 的插件组合**，得到：

| 主模型调用的工具 | 执行 backend | LLM provider | model | 固定 effort |
|---|---|---|---|---|
| `dev_flash_low` | `spawn` | `dsh-opencode-go` | `deepseek-v4.1-flash` | `low` |
| `dev_flash_high` | `spawn` | `dsh-opencode-go` | `deepseek-v4.1-flash` | `high` |

片段使用已核查的 `@deepseek-ai/dsh-tool-subagent` Config 字段：`toolName`、`modelSelection: false`、`agentOptions` 和 `maxDepth: 1`。`config.provider: spawn` 指执行后端；`config.agentOptions.provider` 才是 LLM provider。固定配置里的 effort 用 `reasoningEffort`。它是可供现有 DSH loader 合并的插件条目数组，宿主 profile 的具体嵌套位置按实际 composition 确认；完整 profile 仍需加载测试。

在固定源码中，关闭 `modelSelection` 隐藏工具调用的动态模型参数，配置的完整 `agentOptions` 会经过真实路由预检。`maxDepth: 1` 由具备 depthLimit 能力的后端约束，根深度为 0。片段省略 agentPreset 时沿用父 preset；这两个工具的深度限制仍会拒绝 child 再次委派。采用独立 worker preset 时可移除团队工具，其他可达创建路径按下文审计。源码索引见 [PATCH-SOURCES.md](../evidence/PATCH-SOURCES.md)。这些事实不代表本包已经在用户 DSH 中加载。

开工审计当前 scope 的其余委派工具：普通 subagent、fork、workflow、Team Presets 与 Agency 入口都可能提供其他创建路径。开发 profile 中仅把上述两个工具作为派发入口，关闭其他可达的开发委派路径或证明它们受同一限制。产品插件的集成测试环境单独维护。保留有效的取消、消息和完成收集工具。

当实际宿主只能提供已有 `subagent` 动态入口时，可沿已验证 schema 使用显式 `provider`、`model`、`reasoning_effort` 三字段，effort 只取 `low` 或 `high`。须满足 Host 当前授权、工具的 `modelSelection` 配置及逐模型能力。这个降级入口的限制依赖主模型遵守分工与验收记录；只有真正限制了所有可达创建路径，才能声称执行层强制约束。项目自有 `team_delegate`、`team_routes` 处于待开发阶段，开工指令不依赖它们。

## 2. 谁决定、谁实现、谁验证

| 责任 | Flash max 主模型 | Flash low 子智能体 | Flash high 子智能体 |
|---|---|---|---|
| 源码与证据 | 裁定冲突对架构的影响 | 定位指定符号、版本、字段与原始日志 | 复核复杂调用链、反例和证据冲突 |
| 公共契约 | 冻结 schema、生命周期、权限和预算语义 | 按既定格式整理证据 | 提案与评审；由主模型合并公共变更 |
| 模块实现 | 维护共享入口与跨模块集成 | 冻结规则下的机械文档或局部修改 | 单个 policy、adapter、UI 或账本模块的受界实现 |
| 验证 | 确定必要门槛、裁决与最终验收 | 执行已确定命令，原样返回退出码和日志 | 编写行为／反例测试，独立只读审查 |
| Git 与依赖 | 唯一 owner：package、锁文件、hook、共享配置、集成 commit | 返回发现 | 提供具体修改提案或独立评审 |

`low` 任务必须有明确输入、有限文件范围和可检查输出。它不自行变更公共接口、权限、预算、持久化或恢复语义。`high` 实现采用主模型已冻结的契约；发现需要改变契约时先交回主模型。状态机的全局设计由 `max` 决定，局部实现和反例测试可交给 `high`。

建议同时最多运行 2 个开发 child，且不得超过宿主实际容量。该数字是本包的开发节奏建议，用户可调整；它与成品三档的 4/3/2 并发设计分别管理。并行任务拥有互不重叠的写集合；一个模块实现完成后，再派独立 `high` reviewer 看冻结后的 diff。

## 3. 派发与升级

主模型按 `prompts/01-TEAM-ROLES.md` 的任务信封提供 cwd、文件所有权、输入证据、冻结接口、验收命令、期望 route 和输出位置。`spawn` 子会话需自包含上下文，任务信封必须附必读路径、关键约束及当前检查点。

先判断任务性质：确定性检索、整理和执行用 `low`；需要推理的单模块实现、测试设计和审查用 `high`；架构和跨模块决策留给主模型。独立任务可并行，依赖关系串行，证据被后续任务直接复用。

子智能体报告 `completed / partial / blocked`，返回实际 route、文件 diff、命令和退出码、产物路径、已发生副作用与待处理问题。实际 route 以宿主解析/请求记录为准，不能用子智能体自述代替。route 缺失时标记 unknown。

`low → high` 的接管由主模型发起，先收集前任状态、停止冲突写入，再连同检查点改派。`high` 无法完成时由主模型接管或缩小任务。所有子智能体禁止继续委派；禁止创建 `max` child、Codex child 或其他开发模型。取消后核对终态，再回收文件所有权。

## 4. 产品验收边界

成品的 Codex／Flash 路由、产品 persona 和三档 AU 保留原设计。开发者用合成 provider/fixtures 验证完整矩阵；开发时真实子智能体维持本文件的允许集合。Codex child 在线验收先保持 not-run/blocked，并列明独立产品验收环境及授权条件；通过开发脚本执行模型调用也必须遵守当前范围。

DEV03 证明真实主/子 route 与递归边界，DEV04 证明任务分工、接管和写集合符合约定。模型配额和开发成本按实际 usage 单独记录；本包不规定开发队伍凑比例，也不把开发费用混入产品的 AU 校准样本。
