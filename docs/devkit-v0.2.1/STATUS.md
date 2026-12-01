# 实现与验证状态

本文件记录 v0.2.1 交付包生成时的状态；后续开发进展使用 `execution/PROGRESS.template.md`。

| 项目 | 本次状态 | 证据 |
|---|---|---|
| v0.2.1 工程与开发队伍补丁 | 已加入指令与模板 | PATCH-v0.2.1.md |
| Angular／汉字规则与 Git hook | 临时目录真实测试；目标仓库待接线 | evidence/PATCH-VALIDATION.md |
| 指定路径 Git/pnpm 初始化 | 待目标环境执行 | execution/REPOSITORY-SETUP.md |
| Flash max/low/high 开发队伍 | 配置片段已附；真实模型调用待验收 | execution/DEVELOPMENT-TEAM.md |
| 原始工程计划与交接 | 完整保留 | docs/ 与 offline-template/ 原文件 |
| 第三方兼容方案 | 固定源码调研完成 | 兼容补充、合并来源锁 |
| 开发与评审提示词 | 已打包 | prompts/ |
| 纯策略和 AU 参考计算 | 可运行 | offline-template/ |
| 11 项离线测试 | 以本次记录为准 | evidence/VALIDATION.md 与原始日志 |
| 两第三方插件的 DSH 版本声明计算 | 以本次记录为准 | evidence/manifest-compatibility.json |
| 生产插件 bundle、注册、Settings UI | 待实现 | execution/ 中的工作包 |
| root/child 在线模型请求 | 待环境验收 | 真实模型目录、能力与请求证据待填 |
| Team Presets 与 Agency adapter | 待实现 | 兼容补充与专项提示词 |
| 共享并发准入、全树预算与恢复 | 待实现 | WP5 与产品验收矩阵 |
| 三档真实质量与实际消耗排序 | 待校准 | 固定任务包实验待运行 |

F：固定源码事实；D：本项目设计；V：实际环境/集成验收。合成 fixture、纯函数结果和 manifest 范围计算各自只证明对应层次。

每次结果区分 `passed / failed / not-run / blocked`，并附 command、版本、环境、实际输出和范围。未知 usage 保留 unknown；开始推理后发生错误或取消，按已知 usage 结算，确认终态后释放并发名额，未确认消费保持待对账。
