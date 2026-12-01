# Compatibility matrix

## 目标与实测

| 维度 | 目标 | 实测 | 结论 |
|---|---|---|---|
| DSH Host | `0.2.3-alpha.3` | `0.2.2-rc.5` runtime；`0.2.3-alpha.3` types | target typecheck pass；runtime still 0.2.2-rc.5 |
| DSH manifest gate / install | 可安装与加载 | `dsh plugin add` 到隔离 web profile 成功，Host 与 client bundle 加载 | pass（isolated smoke on 0.2.2-rc.5） |
| 固定 0.2.3-alpha.3 API | host + client typecheck | `pnpm typecheck:target` | pass（compile-time） |
| dsh-opencode-go | `0.5.3` | `0.4.9` | partial；未验证目标版本 catalog |
| Team Presets | `0.3.6` | `0.3.4` | not-run adapter |
| Agency | `1.4.1` | `1.4.0` | only L1 pure argument bridge |
| Node | `>=22.12` | `v26.13.1` | pass for local build |
| Web settings page | DSH web profile | Settings section visible；保存 revision 0→1 | pass（isolated smoke） |
| 真实 Flash 根/子 route | exact request header | 根与 child 均为 `dsh-opencode-go/deepseek-v4.1-flash/low` | **pass** |
| 真实 team tools | model tool call + result | `team_routes` 与 `team_delegate` 均有 durable 事件 | **pass** |
| 三档 preset roster | DSH web profile | 高质量/默认/经济/worker 均显示为 Custom | pass（isolated smoke） |
| Desktop / headless | 另行验证 | 未执行 | not-run |

## Host API 使用

| API | 用途 | 事实状态 |
|---|---|---|
| `ctx.settings.configure` / `settings/document-updated` | 自定义设置页与 revision | F（本机源码） |
| `ctx.configForms`（client） | snapshot / subscribe / mutate | F（本机源码） |
| `ctx.slots` | `settings.section` 页面注册 | F（本机源码） |
| `ctx.agentPresets.register` | 三档 lead + worker preset | F（本机源码），V 未挂载 |
| `ctx.sessionProjections.register` | tier、Host allowlist、model selection | F（本机源码） |
| `ctx.llm.resolveModelInfo` / `resolveCallConfig` | exact route、effort、adapter 默认 | F（本机源码），V 未真实模型 |
| `ctx.subagents.startActivation` | 原生 managed child | F（本机源码）+ V（Flash child `smoke-child` 返回 `CHILD_OK`） |
| `ctx.tools.execute` | Agency 官方工具管道 wrapper | F（本机源码），V 未在装有 Agency 的 profile 调用 |
| `agent.model.select` | session 根模型选择 | F + V：`model/selection` 与首个 `request/header` 均为 `dsh-opencode-go/deepseek-v4.1-flash/low` |
| `ctx.heteroModelRouter` | Team Presets 路由服务 | D；参考补丁已生成，未在完整 DSH checkout 编译 |
| `session.append` | tier 事件 | F（本机源码） |

## 未覆盖入口

- 原始 `subagent`、`subagent_fork`、`workflow` 等 DSH 工具不在本插件预算/路由内；其 child 可被 observed 记账，但没有预约/硬上限。
- Team Presets 的成员创建代码已有固定 0.3.6 参考补丁，但未编译/联合运行；当前原版插件仍按自身 route 工作。
- `team_agency` 只保护它自己的 wrapper 调用；如果主模型直接调用原 `summon_expert_team`，该路径仍只做 observed 记账，不能保证预算/槽位强制。
- 外部 CLI、脚本、SDK 直接发出的模型请求不在受管理调用树内。
- 多 DSH 进程共享同一 `$DSH_HOME` 时已加 lockfile；网络文件系统/NFS 语义尚未实测。

## 声明规则

在真实 Host 完成以下证据前，README/UI 只能写“技术预览/部分实现”：

1. manifest 安装与加载。
2. Settings 页面保存 revision。
3. 根模型首请求 header。
4. child 首请求 header。
5. Host allowlist 拒绝/允许两侧。
6. cancel、重启、unknown usage。
7. Team Presets / Agency 联合路径。
