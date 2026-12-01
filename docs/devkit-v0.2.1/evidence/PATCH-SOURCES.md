# v0.2.1 补丁的固定源码依据

本索引补充原 `source-lock.json`，覆盖开发队伍配置与提交工具。F 是源码事实，D 是本项目配置选择，V 是临时环境或目标环境的实测。所有文件 SHA-256 见 [patch-source-lock.json](patch-source-lock.json)。

| 编号 | 固定源码 | 符号／用途 |
|---|---|---|
| DEV-S01 | [packages/subagent/tool-subagent/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/index.ts) | `Config / settingsDefaultRoute / execute`：配置 toolName、agentOptions、modelSelection、maxDepth；工具参数与派发路径 |
| DEV-S02 | [packages/subagent/tool-subagent/src/model-selection.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/model-selection.ts) | `requestedAgentOptions / preflightChildLlmRoute`：显式参数与配置合并；effort 字段名称；精确 route 的能力预检 |
| DEV-S03 | [packages/bundle/web-app/presets/standard.patch.yml](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/bundle/web-app/presets/standard.patch.yml) | `preset-standard / delegation group`：实际 Agent Preset plugins 和 delegation 子组合的位置示例 |
| DEV-S04 | [packages/subagent/subagent-spawn-in-process/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent-spawn-in-process/src/index.ts) | `SpawnInProcessProvider`：spawn 支持 agentOptions/depthLimit；新建子会话需要自包含上下文 |
| DEV-S05 | [packages/subagent/subagent/src/child-agent.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/child-agent.ts) | `resolveChildDepth / resolveChildAgentOptions`：绝对深度上限以及父/子模型选项合并 |
| DEV-S06 | [packages/subagent/subagent/src/depth.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/depth.ts) | `delegationDepthOf`：顶层深度 0；持久深度与 runtime 值共同决定深度 |
| DEV-S07 | [packages/subagent/subagent/src/manager.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/manager.ts) | `startLocalNamed / validateModelSelection`：continuable spawn 的真实模型预检与创建路径 |
| DEV-S08 | [packages/subagent/tool-subagent/src/preset-selection.ts](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/preset-selection.ts) | `PresetSelectionConfig / SubagentPresetSelection`：省略 agentPreset 时继承父 preset；实际 worker composition 需要核实 |
| DEV-T01 | [@commitlint/config-angular/index.js](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/@commitlint/config-angular/index.js) | `default export`：官方 Angular 规则配置；实际安装 21.3.0 的此文件逐字节一致 |
| DEV-T02 | [@commitlint/config-angular/package.json](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/@commitlint/config-angular/package.json) | `version / engines`：config-angular 21.3.0 与 Node >=22.12.0 |
| DEV-T03 | [@commitlint/cli/package.json](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/@commitlint/cli/package.json) | `version / engines / bin`：CLI 21.3.0 与 Node >=22.12.0 |
| DEV-T04 | [docs/reference/plugins.md](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/docs/reference/plugins.md) | `Local Plugins / Rule implementation`：配置内插件、parsed.header/body/footer、规则返回值与启用方式 |
| DEV-T05 | [docs/reference/configuration.md](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/docs/reference/configuration.md) | `defaultIgnores / config files`：mjs 配置与默认忽略规则选项 |
| DEV-T06 | [docs/guides/local-setup.md](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/docs/guides/local-setup.md) | `Git hooks / commit-msg`：commit-msg 接线与 pnpm exec 使用 |
| DEV-T07 | [@commitlint/config-angular/README.md](https://github.com/conventional-changelog/commitlint/blob/622525d831c5e54819b1c6111f3f3ec54b504144/@commitlint/config-angular/README.md) | `Rules / type-enum`：所锁 Angular type 列表及规则说明 |

## 事实与本项目选择的边界

DSH 的字段、组合示例和解析路径来自以上固定提交。`dev_flash_low`、`dev_flash_high` 名称、任务分工、Flash max 主模型与 low/high 子智能体集合来自用户要求和本包配置设计。插件片段仅使用上游现有字段；完整 profile 的加载、工具可见范围、effort 支持和首请求保持目标环境待验收。

主模型和两个 child 都显式绑定完整 route，依靠实际 provider 解析能力。`modelSelection: false` 限定该工具的调用参数，`maxDepth: 1` 限定支持深度控制的创建路径；其他工具或插件的委派入口仍须在开发 profile 中审计。

commitlint 临时安装包均为 21.3.0；发布包 metadata 的 gitHead 为 `c0bce295b8c1fbc4f692ec05fb760c8b157fb708`。本次源码检查基线为上表 `622525d831c5e54819b1c6111f3f3ec54b504144`；已核对 `config-angular/index.js` 与实际安装文件逐字节一致。汉字规则是本项目本地插件，其 8 项 CLI 行为和 3 项真实 Git hook 用例见 [patch-tooling-validation.json](patch-tooling-validation.json)。

pnpm 命令的官方说明见 [pnpm add](https://pnpm.io/cli/add)（访问日期 2026-12-01）；本包实际执行 `pnpm add --save-dev --save-exact`，保存依赖版本与测试输出。源码引用固定到 commit，网页文档按访问日期记录。
