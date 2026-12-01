# dsh-hetero-model-router：开发约定模板

## 工作目录、工具与提交

项目名和 package.name 固定为 `dsh-hetero-model-router`；工作根目录固定为 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。初始化或复用该路径的独立 Git 仓库。使用 pnpm 管理包并提交 pnpm-lock.yaml，packageManager 记录实际精确版本。采用 `@commitlint/cli` + `@commitlint/config-angular` 和 `message-has-han` 规则；commit-msg hook 必须实际生效。完整提交 message 至少包含一个汉字，推荐 `feat(router): 新增三档路由`。

## 开发队伍的强制路由

所有开发角色使用 `dsh-opencode-go/deepseek-v4.1-flash`。主模型为 max；只允许 low/high 子智能体。low 做有限源码取证、文档、既定检查与冻结规则下的机械修改；high 做冻结契约下的单模块实现、行为测试、复杂证据复核和独立只读审查。架构、权限/预算/恢复语义、公共接口、根配置、依赖锁和集成属于主模型。

仅主模型经实际 dev_flash_low/dev_flash_high（或经核实的原生显式三字段入口）派发；每次明确 effort 并核对实际 route。子智能体不得再委派。low 的复杂任务交主模型改派 high，high 的跨模块决策交主模型 max。禁止 max child、Codex 开发成员及静默 fallback。缺失能力记录 blocked 并继续可独立完成工作。完整规则见开发包 PATCH-v0.2.1.md、execution/DEVELOPMENT-TEAM.md。

## 目标与证据

实现高质量、默认、经济三档异构模型路由，默认逻辑槽位为 Codex 与 DeepSeek flash；提供模型设置界面、便捷调用、Team Presets/Agency 适配以及可校准 AU 账本。

工程基线读取开发包 docs/ 的完整任务书与兼容补充，来源读取 evidence/source-lock.json。API 事实以固定源码为依据；新增接口标注 D；实际环境结果标注 V。先读取目标仓库原有约定，保留已授权工作和既有项目配置。

## 文件所有权与协作

主开发负责共享类型、schema、公共 router 接口及串行集成。适配器、Settings、计量和测试可由不同 agent 按工作包并行。跨模块变更先记录接口变更并通知相关 owner；独立 reviewer 检查真实请求、快照、恢复和权限边界。

## 实现要求

- 逻辑槽位、用户显示名、精确 provider/model ID 分别保存；以实时目录和 Host 授权做派发前校验。
- Team Presets 的 route 在原快照写入前决定；Agency 使用现有调用参数并明确新建/复用差异。
- 官方 tool pipeline 保留作用域、guard、日志和取消；工具 pre-execute 参数保持只读。
- 两个适配器共用准入和账本；starting/resident/stopping 按运行语义计量并发，预算与容量分别结算。
- usage 不全保留 unknown；输出已包含的 reasoning 不重复累计；实际用量不再乘 effort。
- 模型与 effort 支持、根模型选择和配置保存都必须有真实消费代码。

## 验证与交付

从离线策略、受控宿主适配、真实模型首请求、恢复到完整组合逐层验收；证据区分 passed/failed/not-run/blocked。32 项产品验收、DEV01–DEV04 开发检查与 11 项离线测试分开记录。涉及 Codex child 的在线产品验收保持独立待测，执行时遵守明确授权的验收环境。填写真实构建命令、最小复现、受测版本与限制。

本模板中的仓库命令、目录 owner 和实际支持矩阵，由开发者根据实现补齐；文档不得把未实施项写成已完成。
