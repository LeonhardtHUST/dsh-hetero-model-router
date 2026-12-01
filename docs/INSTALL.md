# Install

## 前置

- Node.js `>=22.12.0`。
- pnpm `12.25.1`（本仓库实际锁定版本）。
- DeepSeek Harness 目标 profile 已完成备份。
- 已安装并登录所需 LLM provider：`openai-codex` 与 `dsh-opencode-go`（或用户自定义的精确 route）。
- Host 模型选择策略中记录团队所需 provider/model allowlist。

## 构建

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm pack
```

产物：`dsh-hetero-model-router-0.1.0.tgz`。

## 安装到 profile

```sh
dsh plugin --profile web add ./dsh-hetero-model-router-0.1.0.tgz
```

> 该命令由 DSH CLI 的 plugin 子命令转发给 pnpm；实际参数需按当前 DSH 版本确认。安装会修改目标 profile 的 `package.json`/lockfile/bundle 列表。先在测试 profile 执行并记录输出。

## 首次加载检查

1. 重启 DSH / 重载 profile。
2. Settings 应出现「异构模型路由」。
3. 新建 Session 应看到 `hetero-quality`、`hetero-default`、`hetero-economy`；`hetero-worker` 供内部 child 使用。
4. 调用 `team_routes`，确认四角色 route 与 unresolved 诊断。
5. 在 Host 模型选择设置中允许所需精确 route。
6. 装载 Agency 时，可用 `team_agency` 包装原 `summon_expert_team`；它要求 `assignments` 给出每位专家的 role。原工具不可见时 wrapper 会拒绝，不会绕过 scope/guard。
7. 用无副作用任务调用 `team_delegate`，检查：
   - child request header 的 provider/model/effort；
   - UI/日志中的 `dispatchId`、`leaseId`；
   - 完成通知；
   - 账本 AU 与 unknown。

## 回滚

```sh
dsh plugin --profile web remove dsh-hetero-model-router
```

或从安装前备份恢复 profile。账本文件位于：

```text
$DSH_HOME/dsh-hetero-model-router/ledger.json
```

回滚插件不会自动删除账本；需要保留审计时不要删除。若删除，先确认没有未对账的 unknown lease。

## 验收状态

本文件是安装步骤，不是安装成功证据。实际安装、加载和首次请求必须填写 `docs/development-evidence/` 并更新 `docs/COMPATIBILITY.md`。

Team Presets 创建前 adapter 的参考补丁位于
`integrations/team-presets/0001-shared-router.patch`。它针对固定 0.3.6
commit，应用/编译步骤见同目录 README；当前不作为默认安装步骤。
