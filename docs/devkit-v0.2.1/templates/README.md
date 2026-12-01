# 模板使用说明

此目录服务于后续实现。`development-subagent-plugins.fragment.yml` 使用现有 DSH 配置字段，供合并到开发 Agent Preset；其余标为 design 的 JSON 是项目设计，需对应消费代码。模板在目标宿主中的注册／启用状态保持待验证。

| 文件 | 使用方式 | 类型 |
|---|---|---|
| AGENTS.template.md | 按目标仓库实际路径和命令补齐后放入仓库根 AGENTS.md | 项目协作约定 |
| goal.template.md | 初始化产品目标与完成标准 | 任务文档 |
| todo.template.md | 结合 execution/WORK-PACKAGES.md 创建跟踪项 | 待办模板 |
| CREDITS.template.md | 核对具体复用内容和上游 LICENSE 后填写 | 来源与归属模板 |
| development-team.design.json | 开发主模型 Flash max、子智能体 low/high 的明确意图 | 本项目开发配置设计，非 DSH schema |
| development-subagent-plugins.fragment.yml | 合并到实际开发 Agent Preset，注册两个固定路由工具 | DSH 已有字段构成的片段，待加载验收 |
| tooling/ | 复制并合并 commitlint 配置、commit-msg hook 和验证脚本 | 可直接使用的工程工具模板 |
| integrations.design.json | 指导实现共享策略与适配器设置，需编写 schema 和消费代码 | 本项目拟设计字段 |
| agency-call-arguments.template.json | 替换真实 team ID 和专家 slug，完成模型授权/能力预检后构造工具参数 | Agency 1.4.1 已有字段 |

`integrations.design.json` 中的字段名、状态和服务绑定是本项目设计，导入前必须有对应实现。旧 Team Presets 的空 provider/model 保留继承语义；新增 policy 绑定必须显式迁移，不能靠空字段推断。

Agency 参数模板表达“团队默认 Flash、高思考 Codex 覆盖某位专家”的默认档示例。尖括号内容是必填占位符。该 JSON 本身不执行调用、不创建团队、不保证已有原生成员换模。Agency 的持久 Team schema 不接受这些模型字段；该模板用于运行时 summon_expert_team 参数。

运行时提示词见 `prompts/04-RUNTIME-ROLE-PROMPTS.md`；进度、PR 和验收证据模板见 `execution/`。模型身份和三档数值继续以 `offline-template/presets.example.json` 的明确候选及设计假设为起点。
