# 项目目标

把 `dsh-hetero-model-router` 实现为可验证、可安装的 DeepSeek Harness 插件，提供：

1. 高质量、默认、经济三档异构协作策略。
2. Codex 与 DeepSeek flash 两个可编辑逻辑槽位。
3. `team_delegate` 与 `team_routes` 稳定模型面入口。
4. Host 权限交集、精确 provider/model/effort 能力预检与无静默 fallback。
5. 根任务级并发与 AU 预算预约、观察 usage 结算、unknown 保留。
6. 真实设置页、三档 preset、根会话默认和恢复语义。
7. 可安装 bundle、lockfile、来源锁、兼容矩阵、测试与未验证项。

## 完成标准

- `pnpm check` 在干净安装的 dev 环境通过。
- 固定目标 Host 上完成安装、加载、设置页、首次根请求、child 请求与取消/恢复证据。
- 所有真实模型 ID、effort 与 Host allowlist 由实际环境证明；不以 fixture 代替。
- 未覆盖入口、未知 usage 与未执行平台明确展示。
- 提交信息通过 Angular + 汉字门禁。
