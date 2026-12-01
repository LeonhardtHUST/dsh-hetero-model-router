# Isolated install / load smoke

状态：**passed（隔离 profile）**

日期：2026-12-01（Asia/Shanghai）

## 环境

- 实际 DSH CLI：`0.2.2-rc.5`
- 隔离 profile：`hetero-router-test`
- 创建方式：

```sh
dsh --profile hetero-router-test --from-default-profile web --dump-config
```

## 安装

```sh
pnpm pack
dsh plugin --profile hetero-router-test add /mnt/d/Projects/GitHub/dsh-hetero-model-router/dsh-hetero-model-router-0.1.0.tgz
dsh plugin --profile hetero-router-test list
```

结果：

```text
+ dsh-hetero-model-router 0.1.0
Done in 313ms
dsh-hetero-model-router@0.1.0
```

安装时 pnpm 报 10 个 peer dependency issues。原因是隔离 profile 只安装插件包本身，DSH core/client 包由 Host bundle 提供；实际加载成功，说明当前解析路径可用，但目标 profile 的安装矩阵仍需逐版本验收。

## 加载与 UI

启动：

```sh
dsh --profile hetero-router-test --no-open --port 0
```

输出：

```text
dsh web: http://127.0.0.1:42059/?token=<redacted>
```

浏览器检查（截图）：

- Settings 左侧出现「异构模型路由」。
- 页面显示三档估算：614.00 / 291.25 / 136.00 AU（B=100）。
- 逻辑槽位显示 Codex 与 DeepSeek flash 的初始候选，状态 `unresolved`。
- 点击「保存配置」后：
  - `revision 0` → `revision 1`
  - 页面提示「已保存；下一次委派将使用新策略。」
  - 测试 profile `cordis.patch.yml` 写入完整 `hetero-model-router` config。
- Agent presets → CUSTOM 显示：
  - 高质量 → `hetero-quality`
  - 默认 → `hetero-default`
  - 经济 → `hetero-economy`
  - 异构工作单元 → `hetero-worker`
- 将「经济」设为新任务默认并新建 Session 后，composer 显示「经济」。

## 第二轮 smoke（适配器/账本补丁后）

- 37/37 离线测试通过。
- Host bundle 约 840.7 KiB，client bundle 约 123.3 KiB。
- 重新打包并 `remove`/`add` 到同一隔离 profile 后，web 服务再次启动成功。
- Settings dialog 仍可读：三档 AU 614 / 291.25 / 136，两组槽位和角色矩阵正常。
- 启动成功只证明加载与 schema 注册；`team_agency` 的真实 nested call 仍需装好 Agency 的 profile。

## 限制

隔离 profile 没有 Codex/Flash provider，也没有 Host model-selection allowlist。root model default 与真实 child 请求保持 not-run。

## 清理

测试 profile 位于：

```text
/root/.dsh/profiles/hetero-router-test
```

本文记录时测试服务已停止，profile 保留用于复现。
