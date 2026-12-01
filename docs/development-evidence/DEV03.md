# DEV03 — 实际开发 route

状态：**partial — Flash 路径 passed；Codex 路径 blocked**

日期：2026-12-01（Asia/Shanghai）

## 已完成

- 隔离 web profile 安装与加载：
  - `dsh plugin --profile hetero-router-test add ./dsh-hetero-model-router-0.1.0.tgz`
  - 退出码 0；`dsh plugin list` 显示 `dsh-hetero-model-router@0.1.0`。
- Host + client bundle 加载：Settings 出现「异构模型路由」。
- 设置页真实保存：revision `0` → `1`，写入测试 profile `cordis.patch.yml`。
- 三档 + worker preset 出现在 Agent presets → CUSTOM。
- 新建 Session 显示「经济」preset。
- 第二轮最终 bundle 再次启动成功；Settings 页面可读，三档 AU 与角色矩阵正常。
- 新增 `team_agency` 已随 host bundle 注册；未在装有 Agency 的 profile 发起真实调用。
- 新增 observed usage 与文件锁由 37 项离线测试覆盖；真实 Team Presets 互通仍未编译/运行。

## 真实验证（已补）

- 安装 `dsh-opencode-go@0.4.9` 并配置真实账号后：
  - `model/selection` = `dsh-opencode-go/deepseek-v4.1-flash/low`；
  - 首个 `request/header` 与 selection 完全一致；
  - `team_routes(economy,builder)` 真实工具调用返回同一 route；
  - `team_delegate(builder)` 启动 `hetero-worker` child，child 首请求同 route/low，返回 `CHILD_OK`；
  - completion notice 与 managed ledger 结算成功。
- 详细 session id、durable event 与 ledger 数字见 `REAL-ROUTE-SMOKE.md`。

## 仍未完成

- `openai-codex` provider 未装入 smoke profile；Codex 的 `gpt-6.1-sol` 首请求仍 not-run。
- real `team_routes(economy,architect)` 在 Codex 缺失时正确返回 `TEAM_MODEL_UNRESOLVED`，证明无静默 fallback。
- Agency nested call 与 Team Presets 联合运行未跑。

## 证据文件

- `DEV02-router-settings.png`
- `DEV02-custom-presets.png`
- `DEV02-economy-session.png`
- `INSTALL-SMOKE.md`
