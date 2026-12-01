# 工作包状态

状态值：`done` / `partial` / `blocked` / `not-run`。

| 工作包 | 状态 | 交付 |
|---|---|---|
| WP0 环境、Git、pnpm、commitlint | done | DEV01/DEV02；lockfile；hook |
| WP0 真实 route spike | blocked | 当前 Session 无 dev_flash_low/high 工具；未执行真实首请求 |
| WP1 纯策略、配置、AU | done | `src/policy.ts`, `src/config.ts`, 21 policy/config tests |
| WP1 能力解析、Host 权限交集 | done (host) / not-run (live) | `src/host/router.ts`, `projections.ts`; live provider 未在真实模型上执行 |
| WP2 独立 `team_delegate` / `team_routes` | done (source/build) / not-run (live) | tools + spawn activation adapter |
| WP2 全树预算与并发 | partial | managed 路径预约/结算；`team_agency` batch slotCount；外部入口 observed 记账；Team Presets 尚未 reservation |
| WP2A Agency L1/L2 | done (source) / not-run (live) | `buildAgencyTeamArguments()` + `team_agency` 官方管道 wrapper |
| WP2T Team Presets resolver bridge | partial | `ctx.heteroModelRouter` + `integrations/team-presets` 固定 0.3.6 参考补丁；未编译/联合运行 |
| WP3 真设置页 | done (source/build + isolated UI smoke) | `settings.section` client bundle；保存 revision 0→1 |
| WP4 根模型与会话切档 | done (source) / partial (UI preset selection) | root default via `agent.model.select()`, `team_tier`; smoke 中缺 provider，route 未解析 |
| WP4 preset 锁定/恢复 | partial | 依赖 DSH 原生 preset registry；未做真实恢复测试 |
| WP5 全树账本/重启对账 | partial | 文件账本 lock、orphan recovery、observed usage；未覆盖所有外部入口 |
| WP6 联合运行与校准 | not-run | 无真实模型与第三方插件联合环境 |
| WP7 打包与安装 | done (isolated smoke) / not-run (target profile) | tgz；隔离 web profile 安装、加载、Settings/preset smoke |
