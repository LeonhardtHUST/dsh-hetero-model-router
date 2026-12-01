# pnpm、Angular 与汉字提交模板

按 [REPOSITORY-SETUP.md](../../execution/REPOSITORY-SETUP.md) 在指定项目根目录安装。`commitlint.config.mjs` 继承官方 Angular 配置，并注册本项目的 `message-has-han` 本地规则；`commit-msg` 是 Git hook；`check-commit-policy.mjs` 通过实际 pnpm/commitlint CLI 验证 8 个有效／无效输入。

依赖固定为 `@commitlint/cli@21.3.0` 和 `@commitlint/config-angular@21.3.0`；目标工程用 pnpm 安装并提交实际锁文件。模板本身不包含 node_modules，也没有替目标工程安装 hook。配置、hook 和验证脚本均可直接复制，已有同名文件时先合并。

汉字检查覆盖标题、正文与页脚，中文标点本身不足以通过。Angular 的类型和标题规则保持所锁配置原值。推荐提交：`build(repo): 初始化工程与提交校验`。验证结果与固定上游源码见 [PATCH-VALIDATION.md](../../evidence/PATCH-VALIDATION.md) 和 [PATCH-SOURCES.md](../../evidence/PATCH-SOURCES.md)。
