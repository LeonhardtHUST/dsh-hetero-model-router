# 项目目标

状态：待实施。项目名 `dsh-hetero-model-router`；开发根目录 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。

工程开工要求：初始化或复用 Git，pnpm 管包，Angular commitlint + message 含汉字。开发主模型 dsh-opencode-go/deepseek-v4.1-flash max，只允许同模型 low/high 子智能体，任务边界以本包补丁和开发分工为准。

## 交付目标

提供共享模型路由与预算服务、自有三档 preset、Settings 模型修改界面、Team Presets 创建前适配器和 Agency 参数/创建适配器。默认使用 Codex 与 dsh-opencode-go 提供的 DeepSeek flash。

## 完成标准

- 可构建、可安装的真实 DSH 插件及固定依赖。
- 三档策略和能力/授权校验进入真实执行路径。
- 主模型通过适配入口便捷选路；实际模型与持久快照一致。
- 全树用量、预算预约、取消、失败与恢复具备验证证据。
- 原 A01–A22 和兼容 C01–C10 逐项给出真实结果。
- README、CREDITS、安装/回滚、兼容矩阵和 AU 校准报告齐备。

## 当前完成情况

填写实际实现 commit、已通过用例、未运行项和具体阻塞条件。
