# DEV02 — Angular + 汉字提交门禁

状态：**passed（规则矩阵 + 真实 CLI --edit）**

日期：2026-12-01（Asia/Shanghai）

## 工具版本

- `@commitlint/cli@21.3.0`
- `@commitlint/config-angular@21.3.0`
- Git hook：`.githooks/commit-msg` → `pnpm exec commitlint --edit "$1"`
- `core.hooksPath=.githooks`

## 8 条规则矩阵

命令：

```sh
node scripts/check-commit-policy.mjs
```

结果（官方 `@commitlint/lint@21.3.0`，一次进程内加载配置）：

```json
{"total":8,"passed":8,"failed":0,"engine":"@commitlint/lint@21.3.0"}
{"stage":"real-cli-edit","validAccepted":true,"invalidRejected":true,"invalidRuleObserved":true,"passed":true}
```

覆盖：

1. 中文 subject：接受。
2. 英文 subject + 中文 body：接受。
3. 中文 docs：接受。
4. 英文-only：拒绝，`message-has-han`。
5. 仅中文标点/数字：拒绝，`message-has-han`。
6. 缺 Angular header：拒绝，`type-empty`。
7. 未知 type：拒绝，`type-enum`。
8. merge 默认忽略文本：拒绝（`defaultIgnores: false`）。

## 说明

当前 WSL/DrvFs 下单次 `commitlint --edit` 冷启动约 32 秒；规则矩阵改为一次进程加载，另并发执行两次真实 CLI `--edit`（合法接受、非法拒绝）以证明 hook 同一配置可用。Git hook 保留 devkit 要求的 `pnpm exec commitlint --edit "$1"` 形式。

## Web UI 附证

隔离 profile 中的设置页与 preset roster 截图：

- `DEV02-router-settings.png`
- `DEV02-custom-presets.png`
- `DEV02-economy-session.png`
