# 食品健康智能体技术架构选型文档

## 1. 文档目标

本文档重点回答以下几个当前最关键的技术架构问题：

- 智能体核心编排应该使用 Dify、Langflow，还是 LangChain / LangGraph
- 是否需要支持 MCP 扩展
- 是否需要设计 Skill 能力扩展机制
- 是否需要设计知识库
- 第一阶段与后续阶段的推荐架构应该怎么演进

本文档不追求“谁都能兼容”，而是给出适合食品健康智能体这类产品的明确技术建议。

## 2. 先说结论

对于这个食品健康智能体，我的明确建议是：

`核心运行时采用 LangGraph，LangChain 作为上层工具封装；Dify / Langflow 不作为核心生产编排层，只作为原型验证或运营辅助工具。`

同时建议：

- `支持 MCP，但放在扩展层，不要作为第一阶段核心依赖`
- `支持 Skill，但 Skill 应作为内部能力包机制，而不是照搬某个平台概念`
- `设计知识库，但知识库不是核心事实源，核心事实源仍然应是结构化食物库和规则系统`

一句话概括：

`主链路用代码型编排，扩展层用开放协议，知识层做辅助增强。`

## 3. 为什么不建议把 Dify / Langflow 作为核心运行时

这不是因为它们不好，而是因为你的产品类型决定了更适合“代码优先”的编排方式。

你的产品不是一个简单问答机器人，而是一个典型的：

- 有状态
- 有规则
- 有多步任务流
- 有长期记忆
- 有日志与复盘
- 有持续迭代需求

的智能体系统。

这类系统对运行时的核心要求是：

- 状态机清晰
- 可持久化
- 可中断与恢复
- 易于插入规则层
- 易于调试工具调用链路
- 易于把“用户状态、饮食日志、计划、规则判断”作为统一状态管理

这正是 LangGraph 更强的地方。

## 4. 各方案定位判断

## 4.1 Dify 的适合点

Dify 更适合：

- 快速做 AI 产品原型
- 用可视化方式搭建工作流
- 快速集成知识库
- 快速接插件和工具
- 让非研发成员参与配置与调试

根据 Dify 官方文档：

- Agent 节点支持自主工具调用，可选 Function Calling 和 ReAct 等策略
- Dify Agent 应用可集成知识库、工具和 MCP 服务器
- Dify 插件机制支持模型、工具、Agent Strategy、Extension 等扩展

参考：

- Dify Agent 节点文档：https://docs.dify.ai/versions/3-0-x/zh/user-guide/workflow/node/agent
- Dify Agent 应用文档：https://docs.dify.ai/versions/3-0-x/zh/user-guide/application-orchestrate/agent
- Dify 插件文档：https://docs.dify.ai/en/develop-plugin/getting-started/getting-started-dify-plugin

但它不太适合作为你这个产品的主运行时，原因有三点：

### A. 状态控制粒度不够细

你的产品要处理：

- 补问状态
- 分析结果复用
- 记录后更新当日累计
- 日报与周报复盘
- 行为记忆写入策略

这些都更适合代码级状态管理，而不是主要依赖可视化节点拼接。

### B. 规则系统会越来越复杂

食品健康智能体后期规则会涉及：

- 多目标
- 多健康标签
- 多周期趋势
- 可解释风险输出

这类规则更适合沉淀成程序模块，而不是散落在工作流节点里。

### C. 长期来看会遇到“平台逻辑”和“业务逻辑”耦合

早期你会觉得 Dify 很快，但中后期一旦：

- 想细化状态机
- 想把规则层抽象成独立服务
- 想做更复杂的记忆写入与复盘

就容易出现平台工作流和业务逻辑缠在一起的问题。

## 4.2 Langflow 的适合点

Langflow 更适合：

- 可视化搭建和测试 flow
- 快速原型验证
- 拖拽式组合 agent / tools / memory / MCP
- 用作 AI 工作流试验场

根据 Langflow 官方文档：

- Langflow 提供可视化编辑器，可快速搭建并测试工作流
- 支持 Agent 与 MCP
- 可作为 MCP server，也可作为 MCP client
- 支持自定义组件

参考：

- Langflow 总览：https://docs.langflow.org/
- Langflow MCP Server：https://docs.langflow.org/mcp-server
- Langflow Memory：https://docs.langflow.org/memory

但 Langflow 也不建议作为这个产品的核心运行时，原因与 Dify 类似，只是程度稍轻。

额外问题在于：

### A. 记忆更偏“会话记忆”

官方文档显示，Langflow 的 Agent 组件默认内置 chat memory，且主要围绕 session_id 管理消息历史；其默认存储和使用方式更适合对话上下文，而不是你的分层长期用户记忆模型。

参考：

- https://docs.langflow.org/memory
- https://docs.langflow.org/message-history

这意味着：

- “健康档案记忆”
- “行为趋势记忆”
- “策略偏好记忆”

这三类核心记忆仍然需要你在外部自建。

### B. 可视化流程会在复杂任务下变重

你的任务链条是：

- 意图识别
- 补问
- 工具调用
- 规则校验
- 记忆写入
- 下一步动作推荐

随着任务分支增多，可视化节点图会越来越重，维护成本未必低于代码。

## 4.3 LangChain / LangGraph 的适合点

这套组合最适合作为你的核心运行时。

原因不是“更流行”，而是它更符合你产品所需的系统能力。

LangChain 官方文档明确说明：

- LangChain 的 `create_agent` 运行在 LangGraph 之上
- LangGraph 将持久化、checkpoint、streaming、human-in-the-loop 作为一等能力
- LangGraph 支持 durable execution，可在中断后恢复执行

参考：

- LangGraph v1：https://docs.langchain.com/oss/python/releases/langgraph-v1
- LangGraph Durable Execution：https://docs.langchain.com/oss/javascript/langgraph/durable-execution

这非常适合食品健康智能体，因为你需要：

- 多轮补问
- 长任务中断恢复
- 计划生成后等待用户调整
- 分析后等待用户确认是否记录
- 在失败后从中间状态继续

这些正是图式状态编排的强项。

## 5. 推荐选型

## 5.1 第一推荐架构

推荐采用：

`LangGraph 作为主编排框架 + LangChain 作为模型/工具抽象层 + 自建规则引擎 + 自建记忆层 + 自建食物/营养数据服务`

具体分层如下：

- `应用层`
  - Web / App 前端
- `Agent 编排层`
  - LangGraph
- `模型调用层`
  - LangChain
- `工具层`
  - 食物分析、计划生成、记录、复盘等工具
- `规则层`
  - 健康与目标规则引擎
- `记忆层`
  - 用户档案、行为记忆、策略偏好、工作记忆
- `知识层`
  - 结构化食物库 + 文档型知识库
- `扩展层`
  - MCP / Skills / 第三方工具

## 5.2 第二推荐架构

如果你特别希望有可视化配置能力，可以采用：

`LangGraph 为生产主链路 + Dify 或 Langflow 作为运营 / 原型验证 / 内部实验平台`

这个组合比“全押 Dify / Langflow”更稳。

适合场景：

- 产品经理或运营想快速试 Prompt
- 非研发同学想验证知识库回答
- 团队想快速试某个工具 flow

但核心交易链路、主智能体状态机、规则层和记忆层仍然放在代码侧。

## 6. MCP 要不要支持

结论：

`要支持，但不要在第一阶段把系统核心建立在 MCP 之上。`

MCP 的价值非常明确。

根据官方规范，MCP 是一个开放协议，用于让 LLM 应用与外部数据源和工具进行标准化集成。

参考：

- MCP 规范：https://modelcontextprotocol.info/specification/

这对你的产品有三个价值：

### 6.1 降低未来扩展成本

以后你可能要接：

- 外部健康设备
- 第三方营养数据库
- 外卖平台助手
- 配料表解析服务
- 图像识别服务

如果都直接写私有工具协议，后面会越来越散。

MCP 可以作为“扩展工具接入标准”。

### 6.2 方便把你的能力反向输出

未来你的系统也可能把以下能力暴露出去：

- 单餐营养分析
- 一周饮食计划
- 今日总结

这样外部 MCP Client 也可以调用你的能力。

### 6.3 方便团队内部工具生态化

比如把：

- 食物查询
- 计划生成
- 每日复盘

包装成标准化工具服务。

但为什么不建议第一阶段以 MCP 为中心？

- 第一阶段内部工具数量有限
- 自定义工具调用更直接
- MCP 会增加认证、协议、超时、调试复杂度
- 你现在主要任务是把主链路做稳，而不是把生态边界做满

建议方式：

- 第一阶段：内部统一 Tool Interface
- 第二阶段：加一层 MCP Adapter
- 第三阶段：开放 MCP Server / 接更多 MCP Client

## 7. Skill 要不要支持

结论：

`要支持，但建议设计为内部“能力包机制”，而不是一开始做复杂插件平台。`

这里的 Skill，不建议理解成某个平台专属概念，而建议理解成：

`围绕某一业务场景的一组能力组合包`

例如：

- `减脂教练 Skill`
- `控糖饮食 Skill`
- `儿童营养 Skill`
- `外卖健康选择 Skill`
- `高尿酸饮食 Skill`

每个 Skill 可以包含：

- 专属 prompt 增强
- 专属规则集
- 专属工具白名单
- 专属知识源
- 专属推荐动作模板

为什么建议支持？

### 7.1 便于后续做场景化产品

食品健康并不是一个单场景市场。

后面很可能会衍生出：

- 减脂版
- 慢病饮食版
- 家庭配餐版
- 健身版

Skill 机制有助于在同一主智能体之上切换能力组合。

### 7.2 便于版本化和试验

比如：

- `fat_loss_v1`
- `fat_loss_v2`
- `diabetes_control_v1`

这样方便做灰度和 AB 测试。

### 7.3 比插件平台更适合当前阶段

第一阶段没必要把 Skill 做成一个开放 marketplace。

更合适的方式是：

- 先定义 Skill Manifest
- 再定义 Skill 可挂载哪些能力
- 最后在运行时装配到主智能体

建议 Skill 结构至少包含：

- `id`
- `name`
- `description`
- `enabled_tools`
- `rule_packs`
- `prompt_additions`
- `knowledge_scopes`
- `action_templates`

## 8. 知识库要不要做

结论：

`要做，但知识库不是第一事实源，只是增强层。`

这点非常关键。

你的系统里至少有三类“知识”：

### 8.1 结构化事实知识

例如：

- 食物营养数据
- 食物分类
- 份量换算
- 健康标签映射

这类信息不应放在 RAG 知识库里当主来源，而应放在：

- 结构化数据库
- 食物库服务
- 规则配置表

### 8.2 半结构化专业知识

例如：

- 减脂饮食原则
- 控糖饮食建议
- 高血压饮食注意事项
- 儿童营养指南

这类内容适合进知识库，作为解释性和政策性增强上下文。

### 8.3 产品知识

例如：

- 如何记录饮食
- 计划怎么调整
- 产品功能说明

这类也适合放知识库。

所以知识库应该做，但它的定位是：

`为解释、教育、指南型回答提供 RAG 支撑`

而不是：

`替代食物库和规则系统`

## 9. 是否需要在第一阶段就上知识库

我的建议是：

`第一阶段可以做“轻知识库”，但不要把主能力建立在知识库之上。`

推荐做法：

- 第一阶段先不用大规模 RAG
- 先接结构化食物库 + 规则系统
- 再补一个小型指南知识库

知识库第一批内容建议包括：

- 通用健康饮食原则
- 减脂饮食指南
- 控糖饮食指南
- 高血压饮食指南
- 高尿酸饮食注意事项
- 常见食物营养误区

这样知识库主要服务：

- 问答型解释
- 行为教练型建议
- 风险说明补充

## 10. 推荐的总体技术架构

推荐你采用以下结构：

### 10.1 核心运行架构

- 前端应用
- API 网关 / BFF
- LangGraph 主编排服务
- 工具服务层
- 规则引擎服务
- 记忆与用户状态服务
- 食物营养服务
- 知识检索服务

### 10.2 扩展架构

- MCP Client Adapter
- MCP Server Adapter
- Skill Registry
- 外部工具注册中心

### 10.3 数据架构

- 用户档案数据库
- 饮食日志数据库
- 计划与复盘数据库
- 食物营养数据库
- 文档知识库 / 向量检索库

## 11. 研发阶段建议

## 11.1 第一阶段

目标：

- 把主链路跑通

建议选型：

- LangGraph
- LangChain
- SQLite
- 本地文件工作记忆与会话缓存
- 自建 Tool Registry
- 自建 Rule Engine
- 自建 Memory Layer
- 暂不把 Dify / Langflow 放入主链路
- 暂不以 MCP 为中心
- 知识库先做轻量版

## 11.2 第二阶段

目标：

- 提升可配置性与扩展性

建议增加：

- MCP Client 支持
- Skill Manifest 与装配机制
- 知识库增强检索
- 更细的规则包管理
- 数据库升级到 PostgreSQL
- 工作记忆与会话缓存升级到 Redis

## 11.3 第三阶段

目标：

- 平台化与生态化

建议增加：

- MCP Server 开放能力
- 第三方 Skill / Tool 接入
- 多租户知识库
- 配置化规则中心

## 12. 最终建议

如果你现在要拍板，我的建议是：

### 主结论

- 核心主智能体用 `LangGraph`
- 模型与工具抽象用 `LangChain`
- 不建议用 `Dify` 或 `Langflow` 做生产主编排
- `MCP` 要支持，但放在扩展层
- `Skill` 要设计，但先做内部能力包机制
- `知识库` 要做，但定位为增强层，不是主事实源

### 一句话架构判断

`食品健康智能体是一个强状态、强规则、强记忆的业务型 Agent，应该优先选“代码型图编排架构”，而不是“低代码工作流平台架构”。`

## 13. 参考资料

- LangGraph v1:
  https://docs.langchain.com/oss/python/releases/langgraph-v1
- LangGraph Durable Execution:
  https://docs.langchain.com/oss/javascript/langgraph/durable-execution
- Langflow Overview:
  https://docs.langflow.org/
- Langflow MCP Server:
  https://docs.langflow.org/mcp-server
- Langflow Memory:
  https://docs.langflow.org/memory
- Dify Agent 节点:
  https://docs.dify.ai/versions/3-0-x/zh/user-guide/workflow/node/agent
- Dify Agent 应用:
  https://docs.dify.ai/versions/3-0-x/zh/user-guide/application-orchestrate/agent
- Dify Knowledge:
  https://docs.dify.ai/en/use-dify/knowledge/readme
- Dify Knowledge Retrieval:
  https://docs.dify.ai/en/use-dify/nodes/knowledge-retrieval
- Dify Plugin:
  https://docs.dify.ai/en/develop-plugin/getting-started/getting-started-dify-plugin
- Model Context Protocol Specification:
  https://modelcontextprotocol.info/specification/
> 历史说明
>
> 本文档主要记录早期“为什么选择 LangGraph”的技术选型讨论。
> 当前代码实现已经切换为 `model-driven agent loop`，因此本文件主要保留为历史决策材料。
