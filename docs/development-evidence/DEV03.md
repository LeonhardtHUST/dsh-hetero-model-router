# DEV03 — 实际开发 route

状态：**partial / blocked for real model requests**

日期：2026-12-01（Asia/Shanghai）

## 已完成

- 隔离 web profile 安装与加载：
  - `dsh plugin --profile hetero-router-test add ./dsh-hetero-model-router-0.1.0.tgz`
  - 退出码 0；`dsh plugin list` 显示 `dsh-hetero-model-router@0.1.0`。
- Host + client bundle 加载：Settings 出现「异构模型路由」。
- 设置页真实保存：revision `0` → `1`，写入测试 profile `cordis.patch.yml`。
- 三档 + worker preset 出现在 Agent presets → CUSTOM。
- 新建 Session 显示「经济」preset。

## 未完成

当前隔离 smoke profile 只组合了 `@deepseek-ai/dsh-base` 与 `@deepseek-ai/dsh-web-app`，未安装：
- `openai-codex` 对应 provider；
- `dsh-opencode-go` provider；
- 对应的 Host 模型选择 allowlist。

因此无法证明：
- `deepseek-v4.1-flash / low|high|max` 的实际 low/high 首请求；
- `gpt-6.1-sol / xhigh|high|medium` 的实际首请求；
- 根模型 `agent.model.select()` 对首请求 header 的生效；
- child `startActivation` 的真实 provider/model/effort 三元组。

这些项保持 **blocked / not-run**，不以 UI 可见或合成 fixture 代替。

## 证据文件

- `DEV02-router-settings.png`
- `DEV02-custom-presets.png`
- `DEV02-economy-session.png`
- `INSTALL-SMOKE.md`
