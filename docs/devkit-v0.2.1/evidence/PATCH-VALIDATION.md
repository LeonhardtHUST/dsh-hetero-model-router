# v0.2.1 补丁验证记录

日期：2026-12-01（Asia/Shanghai）。本次验证覆盖新增开发模板、工程工具与包内容；目标目录 `/mnt/d/Projects/GitHub/dsh-hetero-model-router` 的实施状态仍待目标环境执行。

## 已执行结果

| 项目 | 结果 | 原始证据 |
|---|---|---|
| 临时验证环境 | Node v24.22.3、pnpm 11.25.0 | patch-tooling-validation.json |
| 实际安装 | @commitlint/cli 21.3.0、@commitlint/config-angular 21.3.0 | 同上，含发布包 metadata |
| 完整消息规则 | 8/8 CLI 用例通过 | commitlint-checks.log |
| Git commit-msg hook | 3/3 用例通过；非法消息阻止 commit，合法中文 Angular 消息创建 commit | patch-tooling-validation.json |
| 所锁 Angular 源码与安装文件 | index.js 逐字节一致 | patch-tooling-validation.json |
| 开发配置片段 | YAML 解析、两个固定 route 及字段检查 | package-structure.json |
| 原工程文档与离线代码 | docs/、offline-template/ 全部按字节保留 | patch-preservation.json |
| 提示词与包结构 | 5 份提示词合并、JSON 解析、链接、32 项产品用例 + 4 项开发检查 | package-structure.json |

8 项规则输入覆盖中文标题、英文标题加中文正文、中文 docs 消息、纯英文、仅中文标点/数字、缺少 Angular 标题结构、未知 type 和默认 merge 忽略项。最后一项验证 `defaultIgnores: false`。3 项 hook 检查在临时 Git 仓库中真正执行 `git commit`，并核对 commit 计数变化。

原 11 项离线测试结果及日志继续保留在 [VALIDATION.md](VALIDATION.md) 和 [offline-validation.log](offline-validation.log)。本次通过逐字节比较确认其输入与实现保持原值；这些历史结果与新增工具检查分开报告。

## 目标环境待执行

DEV01–DEV04 中的目标路径初始化、真实 DSH profile 加载、Flash max/low/high 的能力解析和首请求、任务边界与接管证据保持 not-run。此次补丁没有发出真实模型请求，也没有把 YAML 静态检查当作宿主集成通过。产品的 32 项验收、Codex 实际调用、设置 UI 与两个第三方 adapter 保持原任务书状态。

解压后执行 `node scripts/verify-package.mjs` 可复查整包摘要。修改模板后应记录新的验证结果；本文件是发布时点证据。
