# Fixed-target typecheck

状态：**passed**

日期：2026-12-01（Asia/Shanghai）

## 目标

对 devkit 固定 DSH 版本 `0.2.3-alpha.3` 的 npm 类型面执行完整 TypeScript 检查（host + client）。

## 命令

```sh
pnpm typecheck:target
```

脚本 `scripts/typecheck-target.mjs` 在临时目录安装：

- `@deepseek-ai/cordis@4.2.0-alpha.2`
- `@deepseek-ai/schemastery@3.20.0-alpha.2`
- `@deepseek-ai/dsh-{agent,agent-preset-registry,llm,session,session-projection,settings,subagent,tools}@0.2.3-alpha.3`
- TypeScript 5.9.3 / zod 4.6.6 / React types

复制 `src/` 与 `tsconfig.json` 后执行 `tsc --noEmit`。

## 结果

```json
{
  "ok": true,
  "target": "0.2.3-alpha.3"
}
```

## 修出的实际差异

`0.2.3-alpha.3` 将 DSH `0.2.2-rc.5` 的：

- `ToolRunContext.toolSet` 改为 `toolStep`；
- `ToolBatchInput.toolSet` 改为 `toolStep`；
- `ToolsService.executable(name, scope, toolSet)` 移除，保留 `get(name, scope)`。

`team_agency` 已改为版本兼容：

- 可见性检查使用两边都存在的 `ctx.tools.get('summon_expert_team', agent)`；
- nested execution 用运行时 feature detection，分别转发 `toolSet` 或 `toolStep`。

## 边界

这只证明**编译期类型兼容**。目标版本的安装、加载、Settings、preset、首次请求、Agency nested call 仍需在真实 `0.2.3-alpha.3` Host 上执行。当前运行时 smoke 仍是 `0.2.2-rc.5`。
