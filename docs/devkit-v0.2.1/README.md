# dsh-hetero-model-router：完整开发指令包 v0.2.1

日期：2026-12-01（Asia/Shanghai）  
项目名：`dsh-hetero-model-router`  
开发根目录：`/mnt/d/Projects/GitHub/dsh-hetero-model-router`

**本次增量见 [PATCH-v0.2.1.md](PATCH-v0.2.1.md)：Git + pnpm + Angular／汉字提交门禁，以及 Flash max 主模型、仅 Flash low/high 子智能体的开发配置。**

本包包含完整工程任务书、兼容补充、主开发与分工提示词、产品运行时角色提示词、工作包与验收矩阵、仓库文档模板、固定源码索引，以及可运行的离线策略模板。解压后即可交给开发 agent 使用。

**当前可运行代码覆盖纯策略、参数校验和 AU 算术。生产 DSH 插件、设置页、在线执行、共享预算账本、Team Presets adapter 与 Agency adapter 按本包任务书开发和验收。**

## 直接交给开发 agent

将完整目录放入开发 agent 可读取的工作区，给它发送下面这段话；把目录名换成实际路径即可：

> 请把 `dsh-hetero-model-router-devkit-v0.2.1/` 作为完整开发指令包。先读 `README.md`、`PATCH-v0.2.1.md` 和 `prompts/00-START-DEVELOPMENT.md`，再按读取顺序实施。项目名为 `dsh-hetero-model-router`，所有开发工作在 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`；初始化或复用该目录的 Git 仓库，用 pnpm 管包，安装 commitlint，采用 Angular convention，提交 message 至少含一个汉字。开发主模型固定 `dsh-opencode-go/deepseek-v4.1-flash`、effort `max`，只派发同模型 `low`/`high` 子智能体，按 `execution/DEVELOPMENT-TEAM.md` 和 `prompts/01-TEAM-ROLES.md` 划定边界。产品的 Codex／Flash 三档设计保持原要求。以固定源码与真实运行证据推进并持续实施，准确报告完成、待测与阻塞。

`prompts/00-START-DEVELOPMENT.md` 提供完整启动提示词，可整段复制。开发 agent 可按 `prompts/01-TEAM-ROLES.md` 分派独立工作包；兼容适配和独立评审分别使用 02、03 文件。`04-RUNTIME-ROLE-PROMPTS.md` 是产品运行时 leader/scout/builder/architect/reviewer 的设计模板。

`ALL-PROMPTS.md` 将这五份提示词完整合并为一份，便于一次上传或复制；分文件版本保持同样内容。

## 阅读顺序与版本关系

1. 本 README、`PATCH-v0.2.1.md`、`STATUS.md`、启动提示词，以及 `execution/REPOSITORY-SETUP.md` 和 `execution/DEVELOPMENT-TEAM.md`。
2. `docs/DSH-Heterogeneous-Team-Engineering-Plan.md`：原始完整目标、策略、计量、宿主契约。
3. `docs/DSH-Team-Plugin-Compatibility-Addendum.md`：共享 router 与两个第三方适配器的增量决策。
4. `execution/WORK-PACKAGES.md`、`execution/ACCEPTANCE-MATRIX.md`：合并后的实施与验收安排。
5. `evidence/source-lock.json`、相关分工提示词、`offline-template/README.md`。

v0.2.1 补丁对工程约定和开发队伍选模优先；原始 `docs/` 与 `offline-template/` 按原字节保留。原文中的旧项目建议名及开发选模建议由补丁覆盖。0.2 兼容补充在第三方集成问题上补充、更新 0.1；新执行计划负责合并实施范围。第三方团队的创建和恢复继续归原插件管理，共享 router 提供模型决策、授权交集、预约与账本。发现尚未覆盖的实际 API 差异时，记录固定源码证据后修订适配方案。

## 文件导航

| 路径 | 内容 |
|---|---|
| `prompts/` | 完整开发启动、开发团队分工、兼容开发、独立评审、运行时角色提示词 |
| `ALL-PROMPTS.md` | 五份提示词的完整合并阅读版 |
| `docs/` | 原工程任务书、原交接书、最新兼容补充；全文保留 |
| `execution/` | 工作包、32 项产品验收、4 项开发环境检查、仓库初始化、开发分工、进度/PR/证据模板 |
| `offline-template/` | 原版离线代码、三档 JSON、合成能力目录、11 项测试、原始来源与验证记录 |
| `templates/` | 目标仓库文档、产品集成模板、开发路由 JSON／DSH 插件片段、commitlint／Git hook |
| `evidence/` | 合并来源锁、源码索引、声明兼容计算、此次离线测试与打包验证结果 |
| `scripts/` | 本包完整性校验、离线检查脚本；只使用 Node 内置模块 |
| `MANIFEST.json`、`SHA256SUMS` | 最终文件清单与完整性摘要 |

所有对外源码引用固定到 commit；上游完整仓库按来源索引获取。包内新增 JSON 和 prompt 协议标明为设计模板，Agency 工具参数及开发 subagent 插件片段使用明确标注的真实字段；其余 design JSON 属本项目格式。

## 运行离线验证

离线包检查使用 Node.js 22 或更新版本；新增 commitlint 工具要求 Node.js ≥22.12.0。在本包根目录执行：

```sh
node scripts/verify-package.mjs
node scripts/run-offline-checks.mjs
```

也可进入原模板目录分别运行：

```sh
cd offline-template
node demo.mjs
node --test policy.test.mjs
```

运行只读取包内文件并进行本地计算，无需安装第三方依赖。此次真实执行结果见 `evidence/VALIDATION.md`。生产插件构建命令由后续实现的 package scripts 决定，本包未编造可安装插件入口。

## 开发队伍路由

所有开发角色使用 `dsh-opencode-go/deepseek-v4.1-flash`。主模型 `max` 负责架构、公共契约、依赖、集成与最终验收；子智能体 `low` 负责有限源码取证、文档和执行既定检查，`high` 负责受界实现、行为测试和独立审查。主模型通过配置片段生成的 `dev_flash_low`／`dev_flash_high` 两个 DSH 工具实例派发；实际挂载和首请求仍需在目标环境核验。详见 [开发配置](execution/DEVELOPMENT-TEAM.md)。

## 产品三档初值与模型身份

| 项目 | 高质量 | 默认 | 经济 |
|---|---|---|---|
| 根模型默认槽位 | Codex | Codex | Flash |
| Codex:Flash 基础工作量软目标 | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| 计划最大活跃 child | 4 | 3 | 2 |
| B=100 的先验规划 AU | 614 | 291.25 | 136 |

Codex 候选绑定为 `openai-codex/gpt-6.1-sol`。Flash 的用户可读名称为 `DeepSeek flash`，DSH provider 为 `dsh-opencode-go`，固定源码中的模型候选为 `deepseek-v4.1-flash`。精确 ID、授权和 effort 都须在实际环境重新核验；设置页允许用户改模型。`opencode-go` 的内部 SDK 名称和 DSH 对外 provider ID 分别处理。

离线 fixture 的 available 和 effort 为合成值。当前代码按角色静态选路；比例是规划软目标，`mainLane` 尚未执行根模型切换，`maxActiveChildren` 尚未执行并发控制。AU 系数属于待校准先验；真实 usage、未知消耗、重试与缓存归一化按任务书处理。

## 预期集成组合

成品的默认工程任务场景采用 Team Presets 管团队，共享 router 管模型策略；Agency 通过明确 adapter 提供按需专家。Team Presets 在读取成员 route 后、校验和持久快照前接入；Agency 先利用 provider/model/reasoning_effort/member_models 参数接入，另行处理原生常驻成员复用与并发。具体源码证据和验收见兼容补充。

开发队伍的 Flash effort 分工见 `01-TEAM-ROLES.md`；成品角色的 Codex／Flash 策略见 `04-RUNTIME-ROLE-PROMPTS.md`。新增工具模板的 8 项规则检查和临时 Git hook 检查见 `evidence/PATCH-VALIDATION.md`；目标路径初始化与真实 Flash 调用保持待环境验收。
