# 食品健康智能体系统设计文档

## 1. 文档目标

本文档描述当前系统设计的核心原则：

- 模型与工具如何协作
- 长期记忆如何约束
- trace/debug 如何落地

重点不是描述旧的 graph 状态机，而是描述当前 `model-driven agent loop` 的职责边界。

## 2. 当前系统总览

当前系统采用如下结构：

`用户消息 -> agent loop -> 模型决策 -> tool calls -> tool results -> 模型继续决策 -> final response`

角色分工：

- 模型负责决策与最终回复
- 工具负责提供结构化事实
- 应用代码负责执行工具、持久化状态、记录 trace

## 3. 设计原则

### 3.1 模型主导决策

当前主链路不再采用“代码先做大量意图路由，再把局部结果交给模型”。

当前原则是：

- 模型决定是否调用工具
- 模型决定是否继续循环
- 模型决定何时结束并返回 final response

代码层不再维护第二套 planner 决策脑。

### 3.2 历史优先于人造摘要

理解用户意图时，优先使用：

- `conversation_history`

而不是大量自定义 session 摘要字段。

长期记忆只保留少量明确确认过的长期用户记忆，不作为历史摘要替代物。

### 3.3 工具只返回结构化结果

工具的职责是产出结构化事实，不直接承担完整对话策略。

例如：

- 餐食分析工具返回营养结构
- 计划工具返回计划结构
- 日志工具返回保存结果

模型再结合上下文决定如何解释给用户。

### 3.4 不使用伪装性兜底回复

当前原则：

- 正常完成就返回真实 final response
- 出错就暴露 error 与 trace

不再用通用寒暄来掩盖真正异常。

## 4. 当前工具协议

工具通过原生 function calling 暴露给模型。

每个工具需要定义：

- `name`
- `description`
- `input_schema`
- `invoke`

当前工具分组：

- profile
- meal
- plan
- summary
- actions

工具设计要求：

- 单一职责
- 输入输出结构化
- 允许模型组合调用
- 避免把展示文案写死在工具里

## 5. 当前长期记忆设计

当前长期记忆采用“极简长期用户记忆”策略。

只保留：

- `user_identity`
- `strategy_preferences`

这些字段的定位是：

- 用户明确确认过的长期信息
- 不依赖模型猜测的稳定偏好

不是：

- 对历史的抽象摘要
- 对最近会话状态的协议化缓存

### 5.1 为什么只保留这几个

原因：

- 它们来源明确
- 更新条件明确
- 不容易语义漂移

而像下面这些抽象字段，目前不作为主设计：

- `current_goal_focus`
- `active_constraints`
- `recent_topics`

因为这些字段更像系统自作主张的摘要，前期容易误导模型。

## 6. 当前上下文输入策略

传给模型的上下文应包括：

- 系统提示
- 当前用户消息
- 完整 `conversation_history`
- 极简长期记忆视图
- 必要的 profile 信息
- 本轮已有 tool results

优先级规则：

1. 当前用户消息中的明确任务
2. 已确认写入系统的长期记忆
3. 原始 `conversation_history`
4. 结构化 tool results

如果旧历史与长期记忆冲突，以长期记忆为准。
如果当前用户正在提出新的昵称、偏好或档案修改，但尚未确认写入，应把它当成更新请求，而不是既有事实。

## 7. 当前 final response 约束

当前 loop 中，模型结束时返回结构化 JSON final response。

核心字段：

- `type = "final"`
- `intent`
- `status`
- `answer`
- `data`
- `memory_suggestions`

说明：

- `memory_suggestions` 只用于建议确认的记忆，如 `user_identity`、`strategy_preferences`
- `data` 当前仍偏通用，下一步会收紧为稳定 UI contract

## 8. trace / debug 设计

debug 模式下，系统记录结构化 trace。

典型事件：

- `load_context`
- `model_request`
- `model_response`
- `tool_call_started`
- `tool_call_completed`
- `tool_call_failed`
- `loop_completed`
- `loop_error`

这些 trace 会：

- 记录在服务端执行中
- 通过 SSE 返回前端
- 在聊天页面直接展开查看

## 9. 当前系统边界

当前系统中：

- 模型负责“想”
- 工具负责“查和做”
- 应用代码负责“执行、持久化、调试、保护边界”

不再让应用代码维护一套和模型竞争的高层对话决策系统。

## 10. 下一步演进方向

当前系统设计下一步建议：

1. 收紧长期记忆策略
2. 把 `data` 收敛为稳定 UI card contract
3. 为真实对话样本持续扩展回归测试

这三项完成后，系统会比继续加代码分支更稳定。
