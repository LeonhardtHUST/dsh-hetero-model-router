# 开发指令包 v0.2：本次验证记录

日期：2026-12-01（Asia/Shanghai）。这些结果描述开发包及离线参考实现；产品安装与联合运行使用 execution/ 中的验收矩阵。

## 已执行结果

| 项目 | 结果 | 原始证据 |
|---|---|---|
| Node.js | v24.22.3 | offline-validation.json |
| 离线策略测试 | 11 项通过，0 失败、0 取消、0 跳过 | offline-validation.log |
| 离线 demo | 进程成功；包含三档先验规划 AU、路由、拒绝、升级和未知消耗示例 | offline-validation.log |
| 原模板完整性 | 原 SHA256SUMS 的 10 个文件条目全部匹配 | offline-validation.json |
| 原工程文件保留 | 3 份完整文档逐字节匹配 | original-document-audit.json |
| 固定源码核查 | 7 个仓库、63 个入口；完整文件哈希与行号范围通过 | source-audit.json、source-lock.json |
| 第三方版本声明计算 | 2 个插件均满足 DSH 0.2.3-alpha.3 的 includePrerelease 规则 | manifest-compatibility.json |

执行命令为 `node scripts/run-offline-checks.mjs`，脚本依次运行原模板测试和 demo。离线能力目录、Host allowlist 与 usage 示例均为合成数据。11 项测试具体内容保留在 offline-template/VALIDATION.md。

## 验证范围

本轮没有执行生产插件安装、真实设置页面、在线目录查询或模型推理。root/child 实际模型选择、Team Presets/Agency 联合运行、并发硬限制、全调用树预算、取消与恢复、真实任务质量均保留待实施或待环境验收。

版本声明计算只执行 manifest gate 谓词；它没有加载第三方插件。原始 22 项验收和新增 10 项兼容验收由 execution/ACCEPTANCE-MATRIX.md 统一跟踪。

## 在解压后验证完整性

最终 SHA256SUMS 对包内文件生成，MANIFEST.json 给出文件清单。解压后在包根目录执行 `node scripts/verify-package.mjs`。原 offline-template/SHA256SUMS 保留原版覆盖范围，根目录 SHA256SUMS 覆盖整包。

修改模板或完成开发后，应保存新的构建和验收证据；原验证日志保留为开发起点的历史记录。
