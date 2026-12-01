# v0.2.1 最小增量：工程约定与开发分工

日期：2026-12-01（Asia/Shanghai）。此补丁落实用户新增的两项要求，适用于本开发指令包的所有实施任务。包版本为 `0.2.1`；生产插件版本由实现项目确定。

## 1. 项目与工程环境

| 项目 | 确定要求 |
|---|---|
| 项目名、目标 package.name | `dsh-hetero-model-router` |
| 唯一开发根目录 | `/mnt/d/Projects/GitHub/dsh-hetero-model-router` |
| 版本控制 | 在该目录初始化 Git；已有独立仓库时保留并复用 |
| 包管理器 | pnpm；记录 packageManager，提交 pnpm-lock.yaml |
| 提交规范 | 官方 `@commitlint/config-angular` 加本项目 `message-has-han` 规则 |
| 汉字要求 | 完整提交消息的标题、正文或页脚至少出现一个汉字；推荐直接写中文 subject |
| 提交门禁 | Git `commit-msg` hook 调用 `pnpm exec commitlint --edit "$1"` |

初始化步骤和可复制文件见 [REPOSITORY-SETUP.md](execution/REPOSITORY-SETUP.md) 与 [tooling](templates/tooling/README.md)。本包附带工具配置和初始化指令；目标机器的仓库初始化、依赖安装和 hook 接线由实施 agent 在指定路径执行并记录结果。此次打包只在临时验证目录测试工具配置。

## 2. 开发时的模型分工

本工程的开发主模型固定为 `dsh-opencode-go / deepseek-v4.1-flash / max`；可委派的子智能体限定为同一 provider/model 的 `low` 和 `high`。这是同模型、不同 thinking effort 的开发分工。

| 层级 | effort | 任务边界 |
|---|---|---|
| 主模型 | `max` | 架构、共享接口、权限与预算状态机取舍、根配置、Git/依赖文件、任务拆分、集成和最终交付 |
| 轻量子智能体 | `low` | 有明确检索目标的源码取证、文档对齐、执行已确定命令、整理原始测试结果、冻结规范下的机械修改 |
| 实现／审查子智能体 | `high` | 冻结接口下的单模块实现、适配器和设置页、行为测试、独立只读审查、复杂证据复核 |

只有主模型派发任务。`low` 碰到复杂实现或证据冲突时返回检查点，由主模型改派 `high`；`high` 碰到跨模块架构或契约变化时交回主模型。子智能体自身不再委派，也不切换到 `max` 或其他模型。

详见 [开发队伍配置](execution/DEVELOPMENT-TEAM.md)、[完整分工提示词](prompts/01-TEAM-ROLES.md)、[配置意图 JSON](templates/development-team.design.json) 和 [DSH 原生工具配置片段](templates/development-subagent-plugins.fragment.yml)。开发开工使用宿主已有委派工具；拟开发的 `team_delegate`、`team_routes` 在实际注册后才可用于产品验收。

开发时每次实际派发都核对 provider、model、effort；缺失能力记录 blocked，继续主模型可独立完成的工作。开发团队的 Codex fallback、Codex reviewer 和 `max` child 均不在此授权范围内。

## 3. 产品策略与版本优先级

成品插件继续实现 Codex／Flash 的高质量、默认、经济三档、模型修改 UI、共享路由及 Team Presets／Agency 适配。其比例、AU 定义、运行时 persona 和 32 项产品验收延续 v0.2。开发队伍使用本补丁的 Flash effort 分工；产品角色使用 `prompts/04-RUNTIME-ROLE-PROMPTS.md` 的设计。

本补丁对项目名、工作目录、包管理器、提交规范和开发队伍路由具有优先级。`docs/` 与 `offline-template/` 的原文按原字节保留，原文中的旧项目建议名和开发模型建议按本补丁覆盖。兼容架构继续以 v0.2 Compatibility-Addendum 为准。产品模型调用的验收状态独立记录；涉及 Codex child 的在线验收先列为待测，后续在明确允许该产品测试的环境执行。

新增开发环境检查 DEV01–DEV04 见 [DEVELOPMENT-ACCEPTANCE.md](execution/DEVELOPMENT-ACCEPTANCE.md)；32 项产品用例编号保持原值。事实、设计、实测继续分列为 F、D、V。
