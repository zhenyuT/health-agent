# 食品健康智能体运行时架构设计文档

说明：

- 本文件名沿用历史命名，便于兼容旧引用
- 当前内容描述的是 `agent loop runtime`
- 不再描述 LangGraph graph runtime

## 1. 文档目标

本文档定义当前聊天主链路的运行时架构。

重点包括：

- agent loop 如何执行
- 原生 function calling 如何接入
- 长期记忆如何参与上下文
- trace/debug 如何暴露

## 2. 当前运行时总结构

当前运行结构：

`Client -> Agent Message API -> Agent Loop -> Model -> Tool Calls -> Tool Results -> Model -> Final Response`

主要组件：

- `app/api/agent/message/route.ts`
- `lib/agent/run-agent.ts`
- `lib/ai/openai-client.ts`
- `lib/tools/registry/*`
- `lib/agent/trace.ts`

## 3. 运行时职责分层

### 3.1 API 层

职责：

- 接收用户消息
- 处理 SSE 输出
- 写入会话消息表
- 把 trace 与最终结果返回前端

### 3.2 Agent Loop 层

职责：

- 加载上下文
- 组装模型输入
- 调用模型
- 执行工具
- 回填工具结果
- 判断 loop 是否结束
- 读取长期用户记忆

### 3.3 Model Client 层

职责：

- 调用 Responses API
- 暴露 tools/function calling 请求能力
- debug 模式下打印请求

### 3.4 Tool 层

职责：

- 以结构化输入输出执行业务动作

## 4. Agent Loop 执行流程

当前 loop 流程如下：

1. 加载 session context
2. 构造首轮输入
3. 向模型发送：
   - system prompt
   - 当前用户消息
   - conversation history
   - 极简长期记忆
   - profile
   - tool definitions
   - 已有 tool results
4. 如果模型返回 `function_call`
   - 执行工具
   - 记录 trace
   - 将 `function_call_output` 回灌给模型
   - 继续下一轮
5. 如果模型返回 final text
   - 解析成 final response JSON
   - 更新长期记忆
   - 返回结果
6. 如果发生异常
   - 记录 `loop_error`
   - 直接报错，不生成伪装性兜底回复

## 5. 工具调用协议

当前采用 Responses API 原生 function calling。

特点：

- tool schema 由应用代码声明
- 模型通过 `function_call` 请求工具
- 应用代码执行工具
- 应用代码通过 `function_call_output` 把结果回传模型

设计意图：

- 让模型负责决策
- 让应用负责安全执行

## 6. 当前上下文设计

当前上下文分为四类：

### 6.1 原始对话历史

这是语义理解的主来源。

用途：

- 承接短回复
- 理解代词、省略和延续关系

### 6.2 profile

这是跨 session 的结构化用户信息。

用途：

- 目标、活动量、饮食偏好等长期约束

### 6.3 long-term memory

这是极简长期用户记忆，不是历史摘要。

当前只保留：

- `user_identity`
- `strategy_preferences`

用途：

- 保存用户明确确认过的长期信息
- 为后续回合提供稳定的偏好输入

### 6.4 tool results

这是本轮 loop 内的结构化中间结果。

用途：

- 避免模型重复请求同一工具
- 让模型在本轮继续推理

## 7. long-term memory 更新策略

当前采用事件驱动更新，而不是每轮全量总结。

规则：

- `user_identity`
  - 用户确认身份信息后写入

- `strategy_preferences`
  - 用户确认偏好后写入

不做：

- 自动 topic summary
- 自动 session intent summary
- 自动 active constraints summary

## 8. Trace 设计

调试模式下记录结构化 trace。

当前事件类型：

- `load_context`
- `model_request`
- `model_response`
- `tool_call_started`
- `tool_call_completed`
- `tool_call_failed`
- `loop_completed`
- `loop_error`

trace 的目标：

- 让开发者直接看到每轮发生了什么
- 快速判断问题出在模型决策、工具执行还是状态更新

## 9. 为什么不再使用旧 graph runtime

旧方案的问题：

- 代码与模型同时在做高层决策
- 容易形成两套脑子
- 短句承接过度依赖手工分支
- 兜底逻辑容易掩盖真实错误

当前 loop runtime 的优势：

- 决策中心统一到模型
- 代码侧职责更清晰
- trace 更贴近真实执行过程
- 工具扩展更自然

## 10. 当前限制

当前仍有几个限制：

- final response 的 `data` 还未收敛成稳定 card contract
- long-term memory policy 还可以进一步收紧
- 回归测试尚未补齐

这些属于下一阶段优化点，不影响当前主架构方向。

## 11. 结论

当前项目运行时应理解为：

- `model-driven`
- `tool-using`
- `traceable`
- `history-first`

而不是：

- `graph-driven`
- `code-routed`
- `planner-first`
