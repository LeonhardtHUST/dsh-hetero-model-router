# PR：填写具体问题与行为变化

模板状态：待实施。提交时删除填写提示，保留真实结果与证据链接。关联 [工作包](WORK-PACKAGES.md) 和 [验收矩阵](ACCEPTANCE-MATRIX.md)。

## 问题与结果

说明当前具体问题、对用户的影响以及本次修改后的行为。记录本 PR 覆盖的 WP/验收 ID；首次接入第三方时标明是 L1 参数建议、正式创建 adapter 还是经过完整准入验收的执行控制。

## 变更范围

| 项目 | 本次变更 |
|---|---|
| 工作包／验收 ID | 待填写 |
| host / client / adapter / upstream patch | 待填写 |
| 新增本项目接口、字段、事件 | 待填写；逐项注明本项目定义 |
| 上游固定 commit 与本地 diff | 待填写 |
| 配置／durable snapshot 迁移 | 待填写；包括旧数据与回滚 |
| 正式支持 profile、平台和组合 | 待填写 |

## 路由与生命周期决定

说明适用项：默认候选、用户别名与精确 ID 的绑定、真实 effort；Host allowlist 与 revision 复查；fixed/inherit/policy；根模型默认及单会话动作；Team snapshot 的提交点；Agency 新建、运行中重复召唤拒绝及可复用成员的 retained route；请求前预算准入、取消及恢复。

同一 root 多编排器时，说明原始入口与适配入口如何共用准入，成员工具范围如何保持，starting/resident/stopping 如何计入活跃上限。仅查询容量的实现不能宣称原子上限。

## 验证

| 实际命令／环境 | 层级 | 结果／exit code | 证据 | 支持的验收 |
|---|---|---|---|---|
| 待执行 | B/U/H/L/R/S/UI/P | not-run | 待提供 | 待填写 |

记录实际构建 commit、lockfile、DSH 和两个团队插件版本、provider owner、OS/profile。在线测试列出真实 model ID/effort 与首次请求关联；合成 fixture、离线模板重跑、manifest 检查、实际加载、真实推理分别标识。原模板 11 项通过仅引用为历史参考。

## 消耗、失败与覆盖

说明预算控制层级（委派/step/request）、已覆盖调用树、尚未覆盖入口及 UI 呈现。错误或取消后的已知 usage 照常结算；缺 usage 保留 unknown、已知小计及保守预算占用。并发槽位释放、任务验收和财务结算分别记录。

涉及 AU 时附 costModelVersion、参考工作量、实际参数和校准状态。614/291.25/136 是固定 B=100 的先验算例；实际任务结果另附质量、完成率、时间、返工和用量完整性。

## 风险、迁移与回滚

填写与本次修改相关的具体剩余风险、失败时恢复方法、不可自动重放的写任务检查点，以及回滚后的会话/配置/账本读取方式。版本声明通过和运行兼容结论分别写明。

## 审查清单

- [ ] 公共 DSH 契约与固定源码一致；来源变动已记录。
- [ ] 新增 schema/服务/事件为本项目定义，原插件 strict schema 变更有迁移。
- [ ] wrapper 保留目标工具合法可见性、scope、guard、取消和审计；原入口覆盖清楚。
- [ ] Host 授权、capability、policy revision 与 backend 身份分别验证。
- [ ] root、child、resident/reuse/resume 的实际 route 与 UI 声明一致。
- [ ] 原子预算与活跃容量分别测试；错误／取消按真实 usage 结算。
- [ ] 已有写入副作用的失败路径保持检查点，重启行为可恢复。
- [ ] 生产验收结果有运行证据；未执行内容仍标为 not-run/blocked。
- [ ] 卸载/reload/dispose、支持平台、许可证及脱敏已检查。
- [ ] 独立 reviewer 已给出结论，发布说明限定在实际通过范围。

## 工程与开发分工

记录 pnpm/锁文件、Angular + 汉字提交校验，以及本 PR 开发使用的 Flash low/high 子任务和主模型集成证据。产品模型调用与开发角色分别报告。
