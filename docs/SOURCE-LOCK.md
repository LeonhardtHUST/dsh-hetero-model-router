# Source lock

## 输入开发包

| 项目 | 值 |
|---|---|
| 文件 | `D:\Users\Leon\Downloads\Edge\dsh-hetero-model-router-devkit-v0.2.1.zip` |
| 版本 | `0.2.1` |
| 完整性 | `node scripts/verify-package.mjs` → `Integrity: 62/62 files passed` |
| 离线检查 | 11/11 passed |
| 仓库副本 | `docs/devkit-v0.2.1/` |

原始 `SHA256SUMS`、`MANIFEST.json` 与 evidence 日志完整保留。

## 固定上游

| 组件 | 固定版本 / commit | 用途 | 状态 |
|---|---|---|---|
| DSH | `0.2.3-alpha.3` / `841f76d3c51966375ebed9b25512ebce4ac02079` | Host 契约目标 | F（开发包） |
| dsh-opencode-go | `0.5.3` / `9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798` | Flash 身份 | F（开发包） |
| pi | `v1.3.0` / `71023aec1546d6d677a65669c5665c0927ce0dd0` | Codex 目录 | F（开发包） |
| Team Presets | `0.3.6` / `b571eb5918a59ffd3536372e6ebb10f759cb60f6` | 兼容边界 | F（开发包） |
| Agency | `1.4.1` / `c26c8a760125be0da92c62941f999459733f3689` | 参数契约 | F（开发包） |

## 本次实际构建环境

| 项目 | 值 | 证据 |
|---|---|---|
| OS | Linux / WSL2 | `uname`（DEV01） |
| Node | `v26.13.1` | DEV01 |
| pnpm | `12.25.1` | DEV01 |
| 实际 DSH CLI | `@deepseek-ai/dsh@0.2.2-rc.5` | `dsh --version` / 实际路径（DEV01） |
| TypeScript dev deps | DSH `0.2.2-rc.5` 类型包 | `package.json`, `pnpm-lock.yaml` |
| 固定目标 typecheck | DSH `0.2.3-alpha.3` npm 类型 | `pnpm typecheck:target` / `docs/development-evidence/TARGET-TYPECHECK.md` |
| opencode-go plugin | 实际 profile `0.4.9` | 本机 profile；非固定 `0.5.3` |
| Agency plugin | 实际 profile `1.4.0` | 本机 profile；非固定 `1.4.1` |

> 版本差异是当前最大的兼容风险。代码按实际 `0.2.2-rc.5` 类型构建；固定目标 `0.2.3-alpha.3` 的真实加载与首请求尚未执行。不得把 `0.2.2-rc.5` 构建通过与 `0.2.3-alpha.3` 验收混为一谈。

## 证据等级

- 开发包内源码索引：F（仅限所记录 commit）。
- 本机 installed package source：F（仅限实际版本）。
- 本项目策略与工具：D。
- 单元/构建/静态检查：V（受限范围）。
- 真实 provider、请求、UI、安装：V，尚未执行。
