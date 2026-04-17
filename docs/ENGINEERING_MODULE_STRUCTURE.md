# 食品健康智能体工程目录与模块拆分设计文档

## 1. 文档目标

本文档定义当前工程目录结构与模块边界。

当前版本不再围绕 `LangGraph graph` 组织，而是围绕：

- agent loop
- tool registry
- long-term memory
- trace/debug
- API 与页面

## 2. 当前目录设计原则

### 2.1 按运行职责组织

不要把所有 AI 相关逻辑都塞进一个目录。

当前应按下面职责拆分：

- agent runtime
- model client
- tools
- rules
- memory
- data
- UI

### 2.2 聊天主链路集中在 `lib/agent`

聊天主链路相关逻辑应集中在 `lib/agent/`：

- loop 执行器
- trace 类型
- agent 公共类型
- session 相关服务

不要把 loop 决策散落到 API 路由或页面组件里。

### 2.3 工具层只提供结构化能力

`lib/tools/` 的职责是：

- 暴露给模型的工具定义
- 定义输入 schema
- 执行结构化业务动作

工具层不负责：

- 主循环控制
- 页面展示逻辑

### 2.4 长期记忆只保存少量长期用户记忆

当前不维护大量抽象 session 状态。

长期记忆只应保存少量高确定性的长期用户记忆，例如：

- `user_identity`
- `strategy_preferences`

说明：

- 原始对话历史是 agent 的主要语义来源
- 长期记忆不再承担跨轮承接协议或 artifact 引用职责

## 3. 当前推荐目录结构

```text
app/
  api/
    agent/
      memory/route.ts
      message/route.ts
      session/route.ts
      sessions/
    auth/
    meal/
    plan/
    profile/
    report/
  chat/
  login/
  plan/
  profile/
  report/

components/
  auth/
  chat/
  plan/
  profile/
  report/
  shared/

lib/
  agent/
    run-agent.ts
    trace.ts
    types.ts
    runtime/
      context-loader.ts
      model-loop.ts
      tool-executor.ts
      output-schema.ts
    session/
      session-service.ts
      checkpoint-service.ts

  ai/
    openai-client.ts

  tools/
    registry/
      tool-registry.ts
      tool-schemas.ts
      tool-types.ts
    profile/
    meal/
    plan/
    summary/
    actions/

  rules/
    engine/
    packs/

  memory/
    long-term/
      long-term-memory-store.ts
      file-long-term-memory-store.ts

  data/
    db/
      client.ts
      schema/
    repositories/
    files/

  nutrition/
    food-catalog/
    analysis/

  shared/
    constants/
    types/
    utils/

docs/
```

## 4. 模块职责说明

### 4.1 `lib/agent`

负责：

- agent loop 主执行器
- runtime 子模块编排
- trace 事件定义
- session 级公共类型
- 会话状态更新与长期记忆写入

不负责：

- 食物匹配
- 具体工具实现
- phrase-level 语义理解
- UI 渲染

### 4.2 `lib/ai`

负责：

- 封装模型网关请求
- 封装 Responses API native function calling 请求
- debug 模式下记录模型请求

不负责：

- 决策流程控制
- 长期记忆策略

### 4.3 `lib/tools`

负责：

- 定义模型可调用工具
- 管理 tool registry
- 暴露 input schema
- 执行确定性业务动作

不负责：

- 主 loop 决策
- 开放语义理解
- 页面状态管理

### 4.4 `lib/rules`

负责：

- 风险评估
- 规则包定义

说明：

- 当前 rules 仍保留，但不再被旧 graph 节点强绑定
- 后续可按需要接回 loop 前后处理

### 4.5 `lib/memory`

负责：

- long-term memory 的底层存取
- 文件存储实现

说明：

- 当前 memory 层不负责对话语义摘要
- 只负责保存明确的长期用户记忆

### 4.6 `lib/data`

负责：

- SQLite 访问
- repository 封装
- 文件存储基础设施

### 4.7 `components/chat`

负责：

- 聊天 UI
- SSE 事件消费
- 调试面板渲染

说明：

- debug trace 的可视化展示属于 UI 职责
- trace 的生产属于 agent runtime 职责

## 5. 当前不再保留的结构

以下结构已不再是当前基线：

- `lib/agent/graph/`
- graph state
- planner node
- code-driven routing graph

如果旧文档里还提到这些结构，应视为历史材料。

## 6. 后续演进建议

下一阶段建议新增而不是回退：

- `lib/agent/runtime/context-loader.ts`
- `lib/agent/runtime/model-loop.ts`
- `lib/agent/runtime/tool-executor.ts`
- `lib/agent/runtime/output-schema.ts`
- `lib/agent/build-ui-payload.ts`
- `lib/agent/memory-policy.ts`
- `components/chat/cards/`

目标是：

- 收紧 Harness 边界
- 收紧 memory policy
- 建立稳定 UI contract
- 保持 agent runtime 与 UI 渲染继续解耦
