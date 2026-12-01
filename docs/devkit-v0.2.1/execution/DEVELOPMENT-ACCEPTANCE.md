# 新增开发环境验收 DEV01–DEV04

这些检查针对实施仓库和开发队伍，独立于 A01–A22、C01–C10 的 32 项产品验收。下表是目标环境的开工／交付门槛，当前都待在用户环境执行；临时目录内完成的模板测试单独见 PATCH-VALIDATION。

| 编号 | 范围 | 必需证据 | 目标环境状态 |
|---|---|---|---|
| DEV01 | 项目路径、Git、pnpm | cwd 与 git top-level 均为指定路径；目标独立仓库；package.name 正确；Node/pnpm 版本、packageManager 与 pnpm-lock.yaml | not-run |
| DEV02 | Angular + 汉字提交门禁 | commitlint/config-angular 实际版本；8 条规则用例；commit-msg 通过合法消息、拒绝非法消息；既有 hooks 已正确合并 | not-run |
| DEV03 | 实际开发 route | 主模型 Flash/max，至少一次 low 与 high 首请求；provider/model/effort 三元组与期望一致；额外委派路径和 depth 检查 | not-run |
| DEV04 | 分工和接管 | 任务信封、独立写集合、high 审查记录；low→high/主模型接管时的检查点；子智能体不再委派的证据 | not-run |

证据保存在实施项目 `docs/development-evidence/`（本项目拟议路径），包含日期、真实环境、命令、退出码、脱敏日志、受审 commit 及缺失条件。低思考任务可以执行这些检查；结论由主模型据原始结果确认。不要为补齐 DEV04 人工制造无价值的升级，未发生接管时记录未发生及已检查的规则。
