# dsh-hetero-model-router

面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的异构团队模型路由插件：高质量、默认、经济三档策略，Codex 与 DeepSeek flash 逻辑槽位，按角色路由，Host 权限交集，精确能力预检，原子预算/并发账本，真实设置页，以及可安装的 DSH bundle。

> 状态：**技术预览 / 部分实现**。纯策略、AU、账本、Host 工具、三档 preset 注册与设置页已完成，并在隔离 web profile 中完成安装、加载、设置页保存、preset 显示与新建经济档 Session 的 smoke。真实 Codex/Flash 首请求、第三方 adapter 联合验收仍未执行。详见 [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)。

## 已实现

- **三档策略**：`quality`、`default`、`economy`，默认 C:C/F 根模型与 70:30 / 35:65 / 10:90 计划工作量软目标。
- **逻辑槽位**：`openai-codex/gpt-6.1-sol` 与 `dsh-opencode-go/deepseek-v4.1-flash` 为可编辑的初始候选。
- **角色路由**：`scout`、`builder`、`architect`、`reviewer`；支持 `policy`、`fixed`、`inherit` 三种绑定。
- **Host 边界**：使用 DSH 官方 `subagentModelSelectionPolicy` 投影；未记录 allowlist 时只允许父会话精确 provider/model。
- **实时预检**：`ctx.llm.resolveModelInfo()` / `resolveCallConfig()` 校验精确模型、effort 与 adapter 默认值；不做静默 fallback。
- **原生委派**：`team_delegate` 通过 `ctx.subagents.startActivation()` 的 `spawn` backend 启动 managed child，固定 worker preset、完整 `agentOptions` 与 `maxDepth`。
- **预算/并发**：按 root task 串行化原子预约，上限 4/3/2，预测 AU 先预约、观察 usage 后结算；缺失 usage 保持 `unknown`。
- **设置页**：真实 `settings.section`，使用 `ctx.configForms` 的 revision 写入；编辑槽位、三档角色、预算和执行参数。
- **Preset**：注册 `hetero-quality`、`hetero-default`、`hetero-economy` 与受限 `hetero-worker`。
- **根模型默认**：仅在本插件管理的空白 Session 首次准备前，通过 `agent.model.select()` 应用档位根 route；不修改全局默认。
- **Agency 参数桥**：`buildAgencyTeamArguments()` 生成 `member_models` 的完整三字段参数；未绕过原工具管道。
- **30 项离线测试** 与静态打包门禁。

## 未验证 / 未实现

| 范围 | 状态 | 说明 |
|---|---|---|
| 安装 / 加载 / Settings / preset | **pass（隔离 profile）** | `dsh plugin add`、页面保存 revision 0→1、四个 hetero preset 可见 |
| 真实 Codex / Flash 首请求 | not-run | 隔离 smoke profile 未安装 Codex/Flash provider；当前仅做源码与单元测试 |
| 当前 Host 版本 | partial | 固定目标为 DSH `0.2.3-alpha.3`，本机实际为 `0.2.2-rc.5`；代码按实际版本类型构建 |
| Team Presets 创建前 resolver | not-implemented | 当前提供纯 policy 与 route table；未打固定上游补丁/兼容 fork |
| Agency 正式 wrapper | not-implemented | 仅提供 L1 参数桥；未强制覆盖原 summon 工具全部入口 |
| Web 设置页运行态 | **pass（隔离 profile）** | 已点击打开、保存成功；见 `docs/development-evidence/` 截图 |
| Desktop 设置页运行态 | not-run | 未执行 |
| 全树预算硬上限 | partial | 覆盖本插件 `team_delegate` 管理的路径；外部 CLI/未接入入口不承诺硬上限 |
| 跨进程账本互斥 | partial | 单 Host 进程内原子；多个 DSH 进程共享 `$DSH_HOME` 需要额外锁 |
| 质量/AU 校准 | not-run | 所有系数均为 `prior-unvalidated`，不是价格或套餐倍率 |

## 安装（目标环境）

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm pack
# 在 DSH 环境将生成的 tgz 安装到目标 profile：
dsh plugin --profile web add ./dsh-hetero-model-router-0.1.0.tgz
```

安装前请备份 profile；安装后重启 DSH，确认 Settings 中出现「异构模型路由」。安装命令与 profile 名称需按实际 DSH 版本核验。详细步骤见 [docs/INSTALL.md](docs/INSTALL.md)。

## 使用

模型面工具：

| 工具 | 用途 |
|---|---|
| `team_routes` | 读取当前/指定档位的根 route、四角色 route、规划 AU 与预算快照 |
| `team_delegate` | 执行一次受管理的角色委派；参数 `role`、`task`、可选 `description`/`name`/`risk` |
| `team_tier` | 辅助工具：切换当前根 Session 的档位，已有 child 保持启动快照 |

Host 模型选择策略需允许团队所需精确 provider/model 对。若 Host 关闭或未记录 allowlist，插件只会允许父会话的精确 provider/model，并返回可操作错误，而不是绕过权限。

## 三档初值

| 项目 | 高质量 | 默认 | 经济 |
|---|---:|---:|---:|
| 新根会话默认 | Codex | Codex | Flash |
| Codex:Flash 工作量软目标 | 70:30 | 35:65 | 10:90 |
| Codex effort | xhigh | high | medium |
| Flash effort | max | high | low |
| 最大活跃 child | 4 | 3 | 2 |
| B=100 规划 AU | 614 | 291.25 | 136 |

AU 定义、token 权重与排序条件见 [docs/COST-MODEL.md](docs/COST-MODEL.md)。

## 开发命令

```sh
pnpm typecheck
pnpm build
pnpm test
pnpm check
pnpm check:commits
pnpm verify:devkit
```

提交规范为 Angular convention，且完整提交消息至少包含一个汉字；Git hook 位于 `.githooks/commit-msg`。

## 目录

```text
src/policy.ts            纯路由、能力、AU、Agency 参数桥
src/config.ts            可编辑配置、默认值与合并
src/ledger.ts            根预算/并发预约与持久化
src/host/                Config schema、投影、能力预检、工具、preset、监控
src/client/              settings.section 页面
scripts/                 构建、打包门禁、提交规则检查
test/                    30 项离线行为测试
docs/devkit-v0.2.1/      原始开发指令包（只读输入）
docs/development-evidence/ DEV01–DEV04 实际记录
```

## 证据标记

- **F**：固定 DSH / 上游源码中已核对的事实。
- **D**：本项目新增策略、字段、工具与初值。
- **V**：实际环境安装、调用或 UI 证据。
- 未执行项明确写为 `not-run` / `blocked`，不以离线 fixture 代替线上事实。

## 许可证

MIT。上游来源与归属见 [CREDITS.md](CREDITS.md)。
