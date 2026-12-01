# 固定源码索引

本索引合并原始任务书和第三方兼容补充；每个来源的完整文件 SHA-256 记录于 source-lock.json。源码状态固定于所列 commit，运行环境能力另行验收。

## 仓库基线

| 仓库 | 版本/标签 | Commit |
|---|---|---|
| [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | 0.2.3-alpha.3 | `841f76d3c51966375ebed9b25512ebce4ac02079` |
| [Duskriver/dsh-opencode-go](https://github.com/Duskriver/dsh-opencode-go) | 0.5.3 | `9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798` |
| [earendil-works/pi](https://github.com/earendil-works/pi) | v1.3.0 | `71023aec1546d6d677a65669c5665c0927ce0dd0` |
| [openai/codex](https://github.com/openai/codex) | 固定提交 | `83545f351497540aa2ca4dffecdbc204fc8c0eb6` |
| [WSL043/dsh-codex-subscription](https://github.com/WSL043/dsh-codex-subscription) | 3.2.36 | `ccdeabfea440ae745ed86f7998b6586ad696e796` |
| [bloodarea/dsh-agent-team-presets](https://github.com/bloodarea/dsh-agent-team-presets) | 0.3.6 | `b571eb5918a59ffd3536372e6ebb10f759cb60f6` |
| [MichengAI/dsh-agency-agents](https://github.com/MichengAI/dsh-agency-agents) | 1.4.1 | `c26c8a760125be0da92c62941f999459733f3689` |

## 已核查入口

| 标识 | 文件 | 来源 |
|---|---|---|
| S01 | `src/contracts.ts` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/contracts.ts#L7-L26) |
| S02 | `docs/advanced.en.md` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/docs/advanced.en.md#L64-L71) |
| S03 | `pnpm-lock.yaml` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/pnpm-lock.yaml#L16393-L16395) |
| S04 | `packages/ai/scripts/generate-models.ts` | [固定源码](https://github.com/earendil-works/pi/blob/71023aec1546d6d677a65669c5665c0927ce0dd0/packages/ai/scripts/generate-models.ts#L3152-L3174) |
| S05 | `codex-rs/models-manager/models.json` | [固定源码](https://github.com/openai/codex/blob/83545f351497540aa2ca4dffecdbc204fc8c0eb6/codex-rs/models-manager/models.json) |
| S06 | `packages/preset/agent-preset-registry/src/definition.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/preset/agent-preset-registry/src/definition.ts#L5-L10) |
| S07 | `packages/preset/agent-preset-registry/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/preset/agent-preset-registry/src/index.ts#L368-L387) |
| S08 | `packages/subagent/tool-subagent/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/index.ts#L48-L106) |
| S09 | `packages/subagent/tool-subagent/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/index.ts#L287-L357) |
| S10 | `packages/subagent/tool-subagent/src/model-selection-settings.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/tool-subagent/src/model-selection-settings.ts#L22-L69) |
| S11 | `packages/llm/llm/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L883-L894) |
| S12 | `packages/settings/settings/README.md` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/settings/settings/README.md#L12-L49) |
| S13 | `packages/client/ui-settings/src/client/config-form-types.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/client/ui-settings/src/client/config-form-types.ts#L8-L74) |
| S14 | `packages/client/ui-settings/src/client/contract/slots.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/client/ui-settings/src/client/contract/slots.ts#L67-L88) |
| S15 | `packages/core/agent/src/runtime-types.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent/src/runtime-types.ts#L27-L71) |
| S16 | `packages/subagent/subagent-codex/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent-codex/src/index.ts#L34-L69) |
| S17 | `packages/llm/llm/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L419-L426) |
| S18 | `packages/bundle/web-app/presets/standard.patch.yml` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/bundle/web-app/presets/standard.patch.yml) |
| S19 | `src/catalog.ts` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/catalog.ts#L91-L239) |
| S20 | `src/adapter.ts` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/adapter.ts#L178-L190) |
| S21 | `src/catalog.ts` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/catalog.ts#L322-L410) |
| S22 | `packages/llm/llm/src/types.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/types.ts#L174-L195) |
| S23 | `packages/llm/llm-pi-ai/src/stream.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm-pi-ai/src/stream.ts#L18-L31) |
| S24 | `src/conversion.ts` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/src/conversion.ts#L782-L801) |
| S25 | `docs/usage-analytics.md` | [固定源码](https://github.com/Duskriver/dsh-opencode-go/blob/9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798/docs/usage-analytics.md#L5-L41) |
| S26 | `packages/llm/token-meter/README.md` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/token-meter/README.md) |
| S27 | `packages/api/session-controller/src/commands.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/api/session-controller/src/commands.ts#L161-L196) |
| S28 | `packages/subagent/subagent/src/child-agent.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/child-agent.ts#L219-L277) |
| S29 | `packages/ai/scripts/generate-models.ts` | [固定源码](https://github.com/earendil-works/pi/blob/71023aec1546d6d677a65669c5665c0927ce0dd0/packages/ai/scripts/generate-models.ts#L1084-L1102) |
| S30 | `src/index.js` | [固定源码](https://github.com/WSL043/dsh-codex-subscription/blob/ccdeabfea440ae745ed86f7998b6586ad696e796/src/index.js#L630-L646) |
| S31 | `packages/core/agent-loop/src/agent.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent-loop/src/agent.ts) |
| S32 | `packages/api/session-controller/src/agent.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/api/session-controller/src/agent.ts#L213-L234) |
| COMPAT_001 | `package.json` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/package.json) |
| COMPAT_002 | `README.md` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/README.md#L21-L69) |
| COMPAT_003 | `src/types.ts` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/types.ts#L30-L90) |
| COMPAT_004 | `src/presets.ts` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/presets.ts#L271-L294) |
| COMPAT_005 | `src/client/TeamAgentView.tsx` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/client/TeamAgentView.tsx#L366-L392) |
| COMPAT_006 | `src/application.ts` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/application.ts#L407-L548) |
| COMPAT_007 | `src/member-runtime.ts` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/member-runtime.ts#L589-L630) |
| COMPAT_008 | `docs/developer/architecture.md` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/developer/architecture.md#L9-L18) |
| COMPAT_009 | `src/tool-policy.ts` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/src/tool-policy.ts#L156-L195) |
| COMPAT_010 | `docs/guide/integrations.md` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/guide/integrations.md#L1-L32) |
| COMPAT_011 | `docs/reference/troubleshooting.md` | [固定源码](https://github.com/bloodarea/dsh-agent-team-presets/blob/b571eb5918a59ffd3536372e6ebb10f759cb60f6/docs/reference/troubleshooting.md#L19-L46) |
| COMPAT_012 | `package.json` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/package.json) |
| COMPAT_013 | `CHANGELOG.md` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/CHANGELOG.md#L3-L16) |
| COMPAT_014 | `src/index.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L1118-L1205) |
| COMPAT_015 | `src/index.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L1262-L1321) |
| COMPAT_016 | `src/model-selection.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/model-selection.ts#L262-L377) |
| COMPAT_017 | `src/team-engine.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-engine.ts#L218-L294) |
| COMPAT_018 | `src/team-runtime.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-runtime.ts#L87-L118) |
| COMPAT_019 | `src/team-contract.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-contract.ts#L32-L90) |
| COMPAT_020 | `src/index.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L911-L923) |
| COMPAT_021 | `src/remote.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/remote.ts#L59-L81) |
| COMPAT_022 | `src/index.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/index.ts#L242-L300) |
| COMPAT_023 | `src/team-engine.ts` | [固定源码](https://github.com/MichengAI/dsh-agency-agents/blob/c26c8a760125be0da92c62941f999459733f3689/src/team-engine.ts#L13-L108) |
| COMPAT_024 | `packages/boot/app-boot/src/plugin-compatibility.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/boot/app-boot/src/plugin-compatibility.ts#L51-L76) |
| COMPAT_025 | `packages/subagent/subagent/src/types.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/types.ts#L152-L198) |
| COMPAT_026 | `packages/core/tools/src/contracts.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/tools/src/contracts.ts#L381-L394) |
| COMPAT_027 | `packages/core/tools/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/tools/src/index.ts#L486-L525) |
| COMPAT_028 | `packages/llm/llm/src/index.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/llm/llm/src/index.ts#L65-L78) |
| COMPAT_029 | `packages/subagent/subagent/src/manager.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/manager.ts#L347-L432) |
| COMPAT_030 | `packages/subagent/subagent/src/activation.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/activation.ts#L15-L40) |
| COMPAT_031 | `packages/subagent/subagent/src/manager.ts` | [固定源码](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/subagent/subagent/src/manager.ts#L889-L904) |

## v0.2.1 工程补丁来源

开发子智能体配置与 commitlint 的新增固定源码证据见 [PATCH-SOURCES.md](PATCH-SOURCES.md) 和 [patch-source-lock.json](patch-source-lock.json)。原 7 仓库／63 条产品来源保持原值。
