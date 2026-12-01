# Cost model

版本：`au-v1-prior-2026-12-01`。状态：**prior-unvalidated**。

## 基础工作量 U

冻结参考配置为 `dsh-opencode-go / deepseek-v4.1-flash / low`：

```text
U = (I + 0.1R + W + 4O) / 1000
```

- `I`：普通未缓存输入。
- `R`：cache read。
- `W`：cache write。
- `O`：输出，已包含 reasoning。
- `I`、`R`、`W` 为非重叠类别；adapter 必须归一化后才能标记 `inputTokenSemantics: "exclusive"`。
- `reasoningTokens`、`reasoningEffort`、`totalTokens` 不再次计费。

## 规划 AU

```text
AU_plan = B × (s × wC × kC + (1-s) × wF × kF)
```

| 参数 | 初值 |
|---|---:|
| wC | 4 |
| wF | 1 |
| Codex k: medium/high/xhigh | 1.15 / 1.50 / 2.00 |
| Flash k: low/high/max | 1.00 / 1.25 / 1.80 |

三档 B=100 示例：

| 档位 | 计算 | AU |
|---|---|---:|
| quality | 100 × (0.7×4×2.0 + 0.3×1×1.8) | 614 |
| default | 100 × (0.35×4×1.5 + 0.65×1×1.25) | 291.25 |
| economy | 100 × (0.1×4×1.15 + 0.9×1×1.0) | 136 |

排序条件（当前权重下）：

```text
wC / wF > 0.31143  // quality > default
wC / wF > 0.21342  // default > economy
```

当前 4 满足。用户改权重后必须重算；不满足时 UI 显示警告，不能把失序配置声称为三档。

## 实测 AU

```text
AU_observed = Σ_j w_mj × (I_j + 0.1R_j + W_j + 4O_j) / 1000
```

- 不使用 effort 乘数；effort 只影响规划。
- 每个 attempt 保存 `costModelVersion` 与实际系数快照。
- 流式与 final usage 是同一 attempt 的替换样本，不双算；retry 是另一 attempt。
- 缺失字段：`knownSubtotal` 可用，`completeness=false`，`totalAU=null`。
- 取消/错误后缺少 usage：保持 unknown，不以 0 补齐。

## 账本状态

- `starting → admitted → in_flight → settled`
- `starting → cancelled_before_dispatch`
- `admitted/in_flight → usage_unknown`（重启或缺失 usage）
- 预算余额 = `budgetAU - spentAU - observedSpentAU - unknownAU - reservedAU`。
- unknown 与 reserved 都保守占用预算；并发槽位在确认终态或 Host 重启孤儿对账后释放。
- `observedSpentAU` 是其他入口（Team Presets、原 Agency 直接调用等）观测到的真实 usage；它没有对应预约。
- `observedUnknownCalls` 统计没有完整 usage 的 observed child；它不伪造一个 AU 金额。
- 批次 `slotCount` 表示一次预约占用的 managed child 槽位数；Agency batch 会一次性原子占用 N 个槽位。

## 校准计划

- 12–20 个覆盖源码定位、局部实现、跨模块改动、并发/权限审查的任务。
- 报告通过率、验证失败、返工、时长、总 AU、unknown 比例。
- 所有系数与样本量一起保存；不宣称套餐额度或货币成本。
