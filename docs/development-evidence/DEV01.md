# DEV01 — 项目路径、Git、pnpm

状态：**passed**

日期：2026-12-01（Asia/Shanghai）

| 检查 | 实际值 |
|---|---|
| cwd | `/mnt/d/Projects/GitHub/dsh-hetero-model-router` |
| git top-level | `/mnt/d/Projects/GitHub/dsh-hetero-model-router` |
| git branch | `master` |
| package.name | `dsh-hetero-model-router` |
| Node | `v26.13.1` |
| pnpm | `12.25.1` |
| packageManager | `pnpm@12.25.1` |
| lockfile | `pnpm-lock.yaml` 存在 |
| Git hook | `core.hooksPath=.githooks` |
| OS | `Linux 6.18.58.1-microsoft-standard-WSL2 x86_64 GNU/Linux` |
| 实际 DSH CLI | `0.2.2-rc.5` |

## 命令与原始结果

```text
$ pwd -P
/mnt/d/Projects/GitHub/dsh-hetero-model-router
$ git rev-parse --show-toplevel
/mnt/d/Projects/GitHub/dsh-hetero-model-router
$ node --version
v26.13.1
$ pnpm --version
12.25.1
$ dsh --version
0.2.2-rc.5
$ git config --local --get core.hooksPath
.githooks
```

Devkit 固定 DSH 目标为 `0.2.3-alpha.3`；本机实际为 `0.2.2-rc.5`，已记录为兼容风险，未把两者混同。
