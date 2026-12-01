# Adapter evidence

状态：**partial**

日期：2026-12-01（Asia/Shanghai）

## Agency

- 纯参数桥 `buildAgencyTeamArguments()`：普通单元测试通过。
- `team_agency` wrapper 已注册到 host bundle，并通过 `pnpm typecheck` / `pnpm build` / 加载 smoke。
- wrapper 行为：
  - 只允许根 Session；
  - 检查原 `summon_expert_team` 当前可见；
  - 为 assignments 解析完整 route；
  - 用 `slotCount=N` 原子预约；
  - 通过 `ctx.tools.execute` 调用原工具，不直接 `.execute()` 绕过管道；
  - 观察成员 child usage。
- 未执行：在装有 Agency 1.4.0/1.4.1 的 profile 中发送真实专家团任务，验证 nested tool result、审批/取消、member_models 生效和 usage 结算。

## Team Presets

- 新增 `ctx.heteroModelRouter.resolveTeamPresetMember()` Host 服务：
  - 推断/接受角色；
  - fixed/inherit/policy 三种 binding；
  - 使用 Host allowlist 与 live capability 预检；
  - 返回 decisionId/policyRevision/costModelVersion。
- 针对 `dsh-agent-team-presets@0.3.6` commit `b571eb5` 生成参考补丁：
  - `integrations/team-presets/0001-shared-router.patch`
  - `routingMode?: fixed|inherit|policy`
  - 在 `startActivation` 前调用共享服务，route 继续写入原 durable snapshot。
- 验证：`git diff --check` 与 esbuild 语法解析通过。
- 未执行：应用补丁后的 `pnpm typecheck`（需要完整 DSH_CHECKOUT）、bundle、与真实 Team Presets profile 联合运行。

## 结论

两个第三方入口都已有“正式接入路径”的代码/补丁，但都未达到真实联合验收。任何“已强制覆盖所有 Agency/Team Presets 入口”的说法仍不成立。
