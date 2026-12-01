# AGENTS.md

## 项目边界

- 项目名与 package.name：`dsh-hetero-model-router`。
- 开发根目录：`/mnt/d/Projects/GitHub/dsh-hetero-model-router`。
- 包管理器：pnpm；提交 `pnpm-lock.yaml` 与精确 `packageManager`。
- 主源码 TypeScript ESM；产物提交在 `lib/`，源映射可忽略。
- 开发指令包位于 `docs/devkit-v0.2.1/`，视为只读输入；不要就地修改。

## 事实 / 设计 / 验证

- F：固定 DSH/上游源码事实，必须能指向版本与路径。
- D：本项目的档位、绑定模式、工具、AU 系数与账本字段。
- V：真实安装、首次请求、取消、恢复、UI 与平台验收。
- 合成 fixture、单元测试或预检调用不能写成线上已验证。

## 提交

```sh
git config --local core.hooksPath .githooks
git commit -m "feat(router): 新增三档路由"
```

Angular type 必须有效；完整提交消息至少一个汉字。Git/依赖/锁文件由集成者负责。

## 修改前检查

```sh
pnpm typecheck
pnpm build
pnpm test
pnpm check
pnpm typecheck:target
```

任何跨模块契约、权限、预算、恢复语义的变化都必须有测试或明确 `not-run`。

## 安全

- 不写入真实凭据。
- 不绕过 Host 模型选择 allowlist。
- 不自动重放不确定的写入任务。
- 不对未接入的第三方入口宣称预算或并发已强制执行。
