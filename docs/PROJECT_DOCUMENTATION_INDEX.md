# 食品健康智能体项目文档总览

## 1. 文档目标

本文档是当前项目文档入口，用于回答两件事：

- 哪些文档仍然代表当前实现
- 哪些文档已经退化为历史设计材料

后续无论是开发者还是 AI 助手，都应先读本文档，再决定进入哪些具体文档。

## 2. 当前项目阶段

当前处于：

`第一期 MVP 开发阶段（当前状态：MVP 可演示闭环已打通，聊天主链路已切换为 model-driven agent loop）`

当前实现基线：

- 主聊天运行时：`model-driven agent loop`
- 工具协议：`Responses API 原生 function calling`
- LLM 网关：`OpenAI-compatible Responses API`
- 主业务数据库：`SQLite`
- 长期记忆缓存：`本地文件`
- 运行时根目录：`~/.health-agent/`
- debug 模式：服务端 trace + 页面内 trace 面板

说明：

- 旧的 `LangGraph / planner / graph state` 方案已不再是当前主实现
- 某些历史文档仍保留，用于记录早期设计取舍，但不应视为现状

## 3. 推荐阅读顺序

### 3.1 当前必须优先阅读

1. [项目文档总览](./PROJECT_DOCUMENTATION_INDEX.md)
2. [食品健康智能体产品设计文档](./AGENT_PRODUCT_DESIGN.md)
3. [食品健康智能体系统设计文档](./AGENT_SYSTEM_DESIGN.md)
4. [食品健康智能体运行时架构文档](./LANGGRAPH_RUNTIME_DESIGN.md)
5. [食品健康智能体工程目录与模块拆分设计文档](./ENGINEERING_MODULE_STRUCTURE.md)
6. [食品健康智能体前后端接口设计文档](./API_INTERFACE_DESIGN.md)
7. [食品健康智能体数据库与数据模型设计文档](./DATA_MODEL_DESIGN.md)

### 3.2 仍有参考价值，但不是当前实现基线

10. [食品健康智能体技术架构选型文档](./AGENT_TECH_ARCHITECTURE_DECISION.md)
11. [食品健康智能体规则系统设计文档](./RULE_ENGINE_DESIGN.md)
12. [Food Health Agent Technical Architecture](./TECH_ARCHITECTURE.md)
13. [Food Health Agent UI and Build Plan](./UI_AND_BUILD_PLAN.md)

### 3.3 历史材料

以下文档主要用于回看早期 MVP 方案，不应直接作为当前代码实现依据：

- [MVP_SCOPE_BOUNDARY.md](./MVP_SCOPE_BOUNDARY.md)
- [MVP_DEVELOPMENT_PLAN.md](./MVP_DEVELOPMENT_PLAN.md)
- [ORCHESTRATOR_PROMPT_AND_RESPONSE_SPEC.md](./ORCHESTRATOR_PROMPT_AND_RESPONSE_SPEC.md)
- [MVP_PRD.md](./MVP_PRD.md)

原因：

- 这些文档大量描述了 `LangGraph`、`planner decision`、`graph state` 等旧方案
- 当前聊天主链路已经改为 `agent loop + native function calling`

## 4. 当前文档分层

### A. 产品层

- [AGENT_PRODUCT_DESIGN.md](./AGENT_PRODUCT_DESIGN.md)

回答：

- 产品是什么
- 用户价值是什么

### B. 当前智能体系统层

- [AGENT_SYSTEM_DESIGN.md](./AGENT_SYSTEM_DESIGN.md)
- [LANGGRAPH_RUNTIME_DESIGN.md](./LANGGRAPH_RUNTIME_DESIGN.md)
- [RULE_ENGINE_DESIGN.md](./RULE_ENGINE_DESIGN.md)

回答：

- 当前智能体如何运行
- 模型、工具、rules、长期记忆如何协作
- debug trace 如何落地

说明：

- `LANGGRAPH_RUNTIME_DESIGN.md` 保留原文件名，但内容已更新为当前运行时设计

### C. 数据与接口层

- [DATA_MODEL_DESIGN.md](./DATA_MODEL_DESIGN.md)
- [API_INTERFACE_DESIGN.md](./API_INTERFACE_DESIGN.md)

回答：

- 数据如何落盘
- API 如何暴露
- trace / tool / session 数据如何查询

### D. 工程实现层

- [ENGINEERING_MODULE_STRUCTURE.md](./ENGINEERING_MODULE_STRUCTURE.md)
- [TECH_ARCHITECTURE.md](./TECH_ARCHITECTURE.md)

回答：

- 目录如何组织
- 模块边界如何划分

## 5. 当前实现链路

当前应按下面这条链路理解系统：

`产品设计 -> 系统设计 -> agent loop runtime -> 数据/接口 -> 工程实现`

对应关系：

- 产品目标和能力边界看 [AGENT_PRODUCT_DESIGN.md](./AGENT_PRODUCT_DESIGN.md)
- 当前系统职责划分看 [AGENT_SYSTEM_DESIGN.md](./AGENT_SYSTEM_DESIGN.md)
- 当前聊天主链路运行方式看 [LANGGRAPH_RUNTIME_DESIGN.md](./LANGGRAPH_RUNTIME_DESIGN.md)
- 数据结构与领域模型看 [DATA_MODEL_DESIGN.md](./DATA_MODEL_DESIGN.md)
- API 契约看 [API_INTERFACE_DESIGN.md](./API_INTERFACE_DESIGN.md)
- 工程目录与模块边界看 [ENGINEERING_MODULE_STRUCTURE.md](./ENGINEERING_MODULE_STRUCTURE.md)

## 6. 当前应遵循的实现基线

默认采用以下实现基线：

- 主智能体：单主智能体
- 主聊天运行时：`model-driven agent loop`
- 决策方式：模型主导，多轮 tool use
- 工具调用：`Responses API function calling`
- 模型调用：`OpenAI-compatible Responses API`
- 数据库：`SQLite`
- long-term memory cache：本地文件
- debug：服务端结构化 trace + 页面 trace 面板
- 规则系统：保留独立 rules 模块，但不再作为旧 graph 的固定节点

## 7. 文档维护规则

强制规则：

1. 如果主实现链路变化，必须优先更新本文档中的“当前项目阶段”和“实现基线”
2. 如果某文档已经过时但仍保留，必须在本文档中明确标记为“历史材料”
3. 如果文件名保留但内容语义已变更，必须在本文档中显式说明
4. 新会话中的 AI 助手默认先读本文档

## 8. 给 AI 助手的阅读指引

如果你是新会话中的 AI 助手，请按以下顺序读取：

1. [PROJECT_DOCUMENTATION_INDEX.md](./PROJECT_DOCUMENTATION_INDEX.md)
2. [AGENT_PRODUCT_DESIGN.md](./AGENT_PRODUCT_DESIGN.md)
3. [AGENT_SYSTEM_DESIGN.md](./AGENT_SYSTEM_DESIGN.md)
4. [LANGGRAPH_RUNTIME_DESIGN.md](./LANGGRAPH_RUNTIME_DESIGN.md)
5. [ENGINEERING_MODULE_STRUCTURE.md](./ENGINEERING_MODULE_STRUCTURE.md)
6. 进入实现阶段时，再读 [API_INTERFACE_DESIGN.md](./API_INTERFACE_DESIGN.md) 与 [DATA_MODEL_DESIGN.md](./DATA_MODEL_DESIGN.md)

## 9. 结论

当前项目文档应以“agent loop runtime”而不是“LangGraph graph runtime”来理解。

后续若继续演化，应优先维护这几份主文档：

- `PROJECT_DOCUMENTATION_INDEX.md`
- `AGENT_SYSTEM_DESIGN.md`
- `LANGGRAPH_RUNTIME_DESIGN.md`
- `ENGINEERING_MODULE_STRUCTURE.md`
