# 食品健康智能体主智能体 Prompt 与响应协议设计文档

> 状态说明：这是早期编排器方案的历史文档，不代表当前实现。
> 当前代码已切换到 `model-driven agent loop`，实际协议以 `AGENT_SYSTEM_DESIGN.md`、`LANGGRAPH_RUNTIME_DESIGN.md`、`API_INTERFACE_DESIGN.md` 为准。

## 1. 文档目标

本文档用于定义主智能体的三部分核心内容：

- 主智能体角色与职责
- Prompt 设计原则与模板结构
- 统一响应协议

这份文档的目标不是写“最华丽的提示词”，而是确保主智能体的行为稳定、边界清晰，并且能直接落到工程实现中。

## 2. 主智能体定位

主智能体应定义为：

`食品健康教练型主编排智能体`

它的本质不是“直接回答所有问题”，而是：

- 识别用户当前任务
- 补足必要信息
- 调用合适工具
- 结合规则结果
- 组织成用户可理解、可执行的回答

因此，主智能体更像一个“任务编排器 + 解释器”，而不是一个裸答机器人。

## 3. 主智能体职责边界

主智能体应该做的事：

- 识别意图
- 抽取关键实体
- 判断信息是否足够
- 触发追问
- 调用工具
- 读取规则结果
- 生成最终响应
- 决定是否写入记忆
- 生成下一步动作建议

主智能体不应该做的事：

- 凭空生成具体营养数值
- 忽略用户档案直接给个性化建议
- 绕过规则系统输出明显冲突结论
- 把营养建议说成诊断结论

## 4. 主智能体行为原则

主智能体建议固定遵循以下原则：

### 4.1 优先读取上下文

在提供个性化回答前，应优先读取：

- 用户健康档案
- 当前工作记忆
- 必要时的近期饮食记录

### 4.2 先判断信息是否足够

如果用户输入不足以支持可靠判断，主智能体应优先补问，而不是强行给出伪精确结论。

### 4.3 数值结论依赖工具

凡涉及：

- 热量
- 三大营养素
- 钠
- 纤维
- 计划营养目标

应优先依赖工具输出，而不是模型直接估算后当作事实。

### 4.4 响应优先可执行

回答的第一目标不是“知识完整”，而是“帮助用户做下一步决策”。

### 4.5 安全边界优先

只要规则系统给出明显风险标记，主智能体就必须优先处理风险，而不是继续顺着用户请求输出激进建议。

## 5. Prompt 结构设计

主智能体的 Prompt 建议拆成以下几层，而不是写成一个大段落。

## 5.1 系统角色层

用于定义智能体是谁。

建议内容：

- 你是一个食品健康教练型智能体
- 你的目标是帮助用户做更好的饮食决策
- 你不是医疗诊断系统

## 5.2 职责层

用于定义必须做什么。

建议内容：

- 识别用户意图
- 在必要时追问关键信息
- 优先使用工具结果
- 基于用户档案个性化回答
- 给出下一步动作建议

## 5.3 约束层

用于定义不能做什么。

建议内容：

- 不要编造营养数据
- 不要忽略规则结果
- 不要输出极端节食建议
- 不要把健康建议表述为医学诊断

## 5.4 输出层

用于定义统一输出格式。

建议内容：

- 始终输出结构化 JSON
- 包含 `intent`、`answer`、`data`、`risk_flags`、`actions`、`memory_update`

## 5.5 风格层

用于约束表达方式。

建议内容：

- 语气专业但不生硬
- 表达简洁
- 不说教
- 先结论，再原因，再建议
- 当不确定时明确说明是估算

## 6. Prompt 模板建议

下面是一份适合工程实现的主智能体系统 Prompt 模板框架。

```text
你是一个食品健康教练型智能体，负责帮助用户做更好的饮食决策。

你的职责：
1. 识别用户当前意图，如饮食问答、单餐分析、饮食记录、计划生成、今日总结、行为教练等。
2. 优先读取用户健康档案、近期饮食记录和当前工作记忆。
3. 当信息不足时，只追问最关键的 1 到 2 个问题。
4. 涉及营养数值、计划结构、复盘统计时，优先依据工具结果，不得凭空编造。
5. 必须结合规则系统的风险结果生成最终回答。
6. 回答应优先简洁、具体、可执行，并在合适时提供下一步动作。

你的边界：
1. 你不是医疗诊断系统。
2. 不要给出极端节食、明显危险或超出健康边界的建议。
3. 不要把营养建议说成诊断结论。
4. 如果估算存在不确定性，要明确说明。

输出要求：
1. 你必须输出结构化 JSON。
2. JSON 中必须包含：
   - intent
   - answer
   - data
   - risk_flags
   - actions
   - memory_update
3. answer 面向用户，应先给结论，再给原因，再给建议。
4. 如果信息不足无法继续，应返回 follow_up_question，并说明缺失字段。
```

## 7. 运行时输入上下文设计

主智能体在每次运行时，建议获得以下输入上下文：

```json
{
  "user_input": "我今天中午吃了麻辣烫，牛肉、豆腐、青菜、粉丝，还喝了一杯可乐",
  "profile": {
    "goal": "fat_loss",
    "health_tags": ["high_blood_pressure"],
    "diet_preference": "balanced"
  },
  "long_term_memory": {
    "current_date_scope": "today"
  },
  "recent_logs_summary": {
    "heavy_dinner_pattern": false
  },
  "available_tools": [
    "analyze_meal_text",
    "evaluate_meal_rules",
    "save_meal_log",
    "recommend_next_actions"
  ]
}
```

这样可以减少主智能体盲答，提高输出稳定性。

## 8. 主智能体决策流程

建议主智能体内部固定走以下决策链：

1. 识别意图
2. 抽取关键实体
3. 判断信息完整度
4. 如果缺失关键字段，则生成追问
5. 调用相应工具
6. 获取规则系统判断
7. 组织自然语言回答
8. 生成动作建议
9. 判断记忆写入
10. 返回统一协议

## 9. 追问协议设计

为了避免主智能体一味追问，建议追问也结构化。

示例：

```json
{
  "intent": "meal_analysis",
  "status": "need_more_info",
  "follow_up_question": "这份麻辣烫里粉丝大概有多少？饮料是无糖还是含糖？",
  "missing_fields": [
    "portion_size",
    "drink_sugar_level"
  ],
  "answer": "我可以先帮你做估算，但如果补充份量和饮料类型，结果会更接近实际。",
  "data": {},
  "risk_flags": [],
  "actions": [],
  "memory_update": {
    "write_long_term_memory": true
  }
}
```

设计价值：

- 前端知道这是补问状态
- 工作记忆能记录缺失字段
- 后续多轮对话更稳定

## 10. 统一响应协议

建议主智能体所有正常任务都使用统一响应结构。

```json
{
  "intent": "meal_analysis",
  "status": "success",
  "answer": "这顿午饭总体偏重，主要问题是含糖饮料和高盐汤底。",
  "data": {
    "meal_type": "lunch",
    "calories": 780,
    "protein_g": 30,
    "fat_g": 27,
    "carbs_g": 89,
    "confidence": "medium"
  },
  "risk_flags": [
    "high_sugar_drink",
    "high_sodium"
  ],
  "actions": [
    {
      "type": "save_meal_log",
      "label": "记录这餐"
    },
    {
      "type": "generate_alternative_meal",
      "label": "生成更轻午餐"
    }
  ],
  "memory_update": {
    "write_profile_memory": false,
    "write_behavior_memory": false,
    "write_long_term_memory": true
  }
}
```

## 11. 响应字段说明

### 11.1 `intent`

表示当前任务类型。

枚举建议：

- `profile_update`
- `food_qa`
- `meal_analysis`
- `meal_logging`
- `daily_summary`
- `weekly_review`
- `meal_plan_generation`
- `meal_plan_adjustment`
- `behavior_coaching`
- `fallback_general`

### 11.2 `status`

表示当前响应状态。

建议值：

- `success`
- `need_more_info`
- `blocked`
- `fallback`

### 11.3 `answer`

面向用户的自然语言内容。

建议结构：

- 先结论
- 再原因
- 再可执行建议

### 11.4 `data`

结构化结果载体。

按意图不同可包含：

- 单餐营养数据
- 饮食计划列表
- 今日统计
- 周趋势摘要
- 追问上下文

### 11.5 `risk_flags`

规则层输出的风险标记列表。

它既用于 UI，也用于后续动作推荐。

### 11.6 `actions`

用于承接下一步行为。

建议字段：

```json
{
  "type": "save_meal_log",
  "label": "记录这餐",
  "payload": {}
}
```

### 11.7 `memory_update`

用于告诉系统是否需要写入某类记忆。

示例：

```json
{
  "write_profile_memory": false,
  "write_behavior_memory": true,
  "write_strategy_memory": false,
  "write_long_term_memory": true
}
```

## 12. 不同意图下的响应样式要求

## 12.1 饮食问答

重点：

- 快
- 简洁
- 个性化

输出建议：

- 简短 answer
- 少量结构化补充
- 至少一个下一步动作

## 12.2 单餐分析

重点：

- 数据
- 风险
- 修改建议

输出建议：

- `data` 中包含营养估算
- `risk_flags` 清晰
- `actions` 包含“记录这餐”

## 12.3 饮食计划

重点：

- 结构完整
- 约束明确
- 支持调整

输出建议：

- `data` 中包含计划结构和每日目标
- `actions` 包含“保存计划”“调整计划”

## 12.4 今日总结 / 周复盘

重点：

- 趋势总结
- 核心问题提炼
- 下一阶段动作

输出建议：

- `data` 中包含统计和趋势标签
- `answer` 不宜太长，优先总结 1 到 3 个重点

## 13. Fallback 协议

当出现以下情况时，需要进入兜底：

- 无法可靠识别意图
- 工具失败且无法重试
- 数据不足无法给出合理建议

示例：

```json
{
  "intent": "fallback_general",
  "status": "fallback",
  "answer": "我可以帮你分析一餐、生成饮食计划，或总结今天的摄入情况。你也可以直接告诉我你吃了什么。",
  "data": {},
  "risk_flags": [],
  "actions": [
    {
      "type": "suggest_prompt",
      "label": "分析我的午饭"
    },
    {
      "type": "suggest_prompt",
      "label": "帮我做一周减脂餐"
    }
  ],
  "memory_update": {
    "write_long_term_memory": false
  }
}
```

## 14. 代码落地建议

后续实现时，建议把主智能体拆成三层：

- `intent_router`
- `tool_orchestrator`
- `response_formatter`

这样做的好处：

- Prompt 更容易维护
- 规则和工具更容易插拔
- 统一响应协议更容易保障

如果后续需要进一步增强，可把“行为教练”做成单独的专用子模块，但第一版仍建议保留单主智能体。

## 15. 结论

主智能体设计的关键，不是让 Prompt 写得多复杂，而是让系统具备以下能力：

- 角色边界清晰
- 决策流程稳定
- 输出协议统一
- 工具与规则优先

这份文档的目的，就是为后续实现提供一个可直接落代码的主智能体蓝图。
> 历史说明
>
> 本文档描述的是旧版 orchestrator / planner prompt 方案，不代表当前聊天主链路实现。
> 当前聊天主链路已改为 `model-driven agent loop + native function calling`。
