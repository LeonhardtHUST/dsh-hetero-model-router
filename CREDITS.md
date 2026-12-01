# Credits

本项目在设计与源码事实核对中使用了以下固定上游资料。实现本身独立编写；未直接复制大段上游源码。

- **DeepSeek Harness** — MIT；固定目标版本 `0.2.3-alpha.3`，提交 `841f76d3c51966375ebed9b25512ebce4ac02079`。开发指令包来源锁与实际类型核对依据。
- **dsh-opencode-go** — 固定文档版本 `0.5.3`，提交 `9c241db57b8ef2d55bfd7506ee5e3fdee7f1f798`；Flash provider ID 与 effort 语义。
- **pi** — `v1.3.0`，提交 `71023aec1546d6d677a65669c5665c0927ce0dd0`；Codex provider 模型目录参考。
- **openai/codex** — 提交 `83545f351497540aa2ca4dffecdbc204fc8c0eb6`；上游 reasoning metadata 参考。
- **dsh-agent-team-presets** — 固定参考 `0.3.6`，提交 `b571eb5918a59ffd3536372e6ebb10f759cb60f6`；Team Presets 兼容边界。
- **@michengai/dsh-agency-agents** — 固定参考 `1.4.1`，提交 `c26c8a760125be0da92c62941f999459733f3689`；Agency 参数契约。
- **开发指令包** `dsh-hetero-model-router-devkit-v0.2.1` — 用户提供；完整保留在 `docs/devkit-v0.2.1/`，其 SHA256SUMS 与 MANIFEST 为输入证据。

所有上游许可证以各自仓库为准。若后续直接复制上游源码，必须在对应文件保留许可证头并更新本文件。
