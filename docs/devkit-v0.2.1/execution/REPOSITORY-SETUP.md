# 指定仓库初始化与提交规范

本文件是后续实施指令。执行位置为用户的 Linux/WSL 环境，目标路径是 `/mnt/d/Projects/GitHub/dsh-hetero-model-router`。开始前确认 `/mnt/d/Projects/GitHub` 是预期项目位置；环境未挂载该路径时记录具体阻塞，保留在原路径执行的要求。

## 1. 建立或复用目标 Git 仓库

主模型先读取该路径已有项目约定、文件和 Git 状态。下面的块保留现有仓库；目标尚无自己的 `.git` 时初始化。它核对实际仓库根目录，避免把父目录的仓库误认为本项目仓库。Git 的 remote、分支名和发布动作沿用已有设置与实际授权。

```bash
(
  set -eu
  unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE
  project_dir='/mnt/d/Projects/GitHub/dsh-hetero-model-router'
  mkdir -p -- "$project_dir"
  project_root="$(cd -- "$project_dir" && pwd -P)"
  if [ -e "$project_root/.git" ] || [ -L "$project_root/.git" ]; then
    :
  elif [ "$(git -C "$project_root" rev-parse --is-bare-repository 2>/dev/null || true)" = true ]; then
    printf '%s\n' '目标目录为 bare 仓库，请先核实工作树布局。' >&2
    exit 1
  else
    git init -- "$project_root"
  fi
  repo_root="$(git -C "$project_root" rev-parse --show-toplevel)"
  repo_root="$(cd -- "$repo_root" && pwd -P)"
  test "$repo_root" = "$project_root"
  git -C "$project_root" status --short --branch
)
```

后续所有生产源码、依赖和 Git 操作都在上述项目根目录进行。开发包作为只读输入；按实际路径读取模板并复制需要的内容。

## 2. pnpm 与依赖

本补丁实际验证使用 Node `v24.22.3`、pnpm `11.25.0`、commitlint `21.3.0`。固定的 `@commitlint/cli` 与 `@commitlint/config-angular` 的 Node 下限是 `22.12.0`；Node 还须满足实施项目最终选定的 DSH 和 pnpm 版本要求。来源见 [PATCH-SOURCES.md](../evidence/PATCH-SOURCES.md)。已安装兼容 pnpm 时复用并记录其精确版本；缺失时按目标环境的官方安装方式提供 pnpm。

```bash
cd /mnt/d/Projects/GitHub/dsh-hetero-model-router
node --version
pnpm --version
if [ ! -f package.json ]; then
  pnpm init
fi
pnpm add --save-dev --save-exact @commitlint/cli@21.3.0 @commitlint/config-angular@21.3.0
```

主模型合并 package.json 时，令 `name` 为 `dsh-hetero-model-router`，保留已有必要字段，把实际采用的精确 pnpm 版本写入 `packageManager`，并提交 `pnpm-lock.yaml`。后续安装、执行工具和 scripts 都使用 pnpm；清洁安装使用 `pnpm install --frozen-lockfile`。已有其他锁文件先确认迁移范围，避免并行维护多个包管理器。

## 3. 安装 commitlint 与 hook

模板映射如下。存在同名配置或已有 hooks 时由主模型合并，保留原有有效检查；Git hook 路径按实际已有机制接线。

| 开发包文件 | 目标仓库文件 |
|---|---|
| `templates/tooling/commitlint.config.mjs` | `commitlint.config.mjs` |
| `templates/tooling/commit-msg` | `.githooks/commit-msg` |
| `templates/tooling/check-commit-policy.mjs` | `scripts/check-commit-policy.mjs` |

新仓库没有已有 hook 机制时，复制上述文件后执行：

```bash
cd /mnt/d/Projects/GitHub/dsh-hetero-model-router
chmod +x .githooks/commit-msg
git config --local core.hooksPath .githooks
node scripts/check-commit-policy.mjs
git config --local --get core.hooksPath
```

配置继承 `@commitlint/config-angular`，标题形式为 `type(scope): subject`，scope 可省略。其 type 为 `build`、`ci`、`docs`、`feat`、`fix`、`perf`、`refactor`、`revert`、`style`、`test`；依据所锁配置执行，`chore` 不在该版本 Angular 列表内。汉字规则检查解析后的 header/body/footer，使用 Unicode Han 属性；中文标点和数字不能满足汉字条件。英文标题加中文正文满足本项目的完整 message 要求。

推荐消息为 `build(repo): 初始化工程与提交校验`、`feat(router): 新增三档路由`、`fix(agency): 保留已有成员的模型配置`。`defaultIgnores: false` 使默认忽略的 merge/release 文本也进入规则检查；手写合并消息同样使用符合规范的完整 message。

本地 hook 是提交入口检查。后续接入 CI 时复用相同配置检查实际提交范围，范围从 CI 的真实 base/head 获取。首次 commit 只有在实际存在拟提交改动、相关检查通过且用户身份已配置时执行；保留用户已有 Git 身份。

## 4. 证据与完成条件

DEV01 记录 cwd、Git top-level、真实 package.name、Node/pnpm 版本与 lockfile。DEV02 记录 commitlint 版本、8 个规则用例结果及实际 commit-msg 接线。主模型持有根目录配置、依赖和 hook 的唯一写入权；`low` 可执行已给出的检查并返回原始输出，`high` 可审查工具配置。此次包内临时验证结果见 [PATCH-VALIDATION.md](../evidence/PATCH-VALIDATION.md)。
