# 食品健康智能体前后端接口设计文档

## 1. 文档目标

本文档用于定义食品健康智能体的核心接口设计。

目标：

- 支撑前端页面与主智能体交互
- 保证 tool-calling agent loop 与结构化响应落地
- 兼顾第一阶段快速开发与后续扩展

## 2. 接口设计原则

### 2.1 面向任务，而不是面向数据库表

前端不应直接围绕数据库实体调用接口，而应围绕业务任务：

- 更新档案
- 分析一餐
- 记录一餐
- 生成计划
- 获取总结

### 2.2 主智能体统一入口 + 任务型接口并存

建议同时存在两类接口：

- `Agent 统一入口`
- `显式业务接口`

原因：

- 聊天体验和智能路由需要统一入口
- 页面直达操作更适合显式接口

### 2.3 返回统一结构

前端需要稳定响应结构，不应依赖大段自由文本。

### 2.4 支持流式与非流式

主智能体问答建议支持流式输出。

结构化任务接口可优先使用非流式。

## 3. 接口分层

建议按三层组织：

- `用户与档案接口`
- `Agent 与任务接口`
- `查询与历史接口`

## 4. 用户与档案接口

## 4.1 获取健康档案

`GET /api/profile`

响应示例：

```json
{
  "success": true,
  "data": {
    "age": 29,
    "sex": "female",
    "height_cm": 165,
    "weight_kg": 58,
    "goal": "fat_loss",
    "activity_level": "light",
    "diet_preference": "balanced",
    "allergies": ["peanut"],
    "avoid_foods": ["animal_offal"],
    "health_tags": ["mild_high_uric_acid"]
  }
}
```

## 4.2 更新健康档案

`POST /api/profile`

请求示例：

```json
{
  "age": 29,
  "sex": "female",
  "height_cm": 165,
  "weight_kg": 58,
  "goal": "fat_loss",
  "diet_preference": "balanced"
}
```

响应示例：

```json
{
  "success": true,
  "data": {
    "profile_version": 3
  }
}
```

## 5. Agent 统一入口

## 5.1 主智能体入口

`POST /api/agent/message`

职责：

- 接收用户自然语言输入
- 驱动主智能体运行
- 返回统一响应协议

当前实现请求示例：

```json
{
  "session_id": "s_001",
  "message": "我今天中午吃了麻辣烫，牛肉、豆腐、青菜、粉丝，还有一杯可乐",
  "stream": false
}
```

当前实现响应示例：

```json
{
  "success": true,
  "data": {
    "intent": "meal_analysis",
    "status": "success",
    "answer": "这顿午饭总体偏重，主要问题是含糖饮料和高盐汤底。",
    "data": {
      "parsed_items": [],
      "nutrition_summary": {},
      "analysis_confidence": "medium"
    },
    "pending_confirmations": [],
    "memory_suggestions": [],
    "risk_flags": [],
    "actions": []
  }
}
```

## 5.2 Agent 流式消息接口

`POST /api/agent/message`

用途：

- 聊天式交互
- 计划生成流式展示
- 总结报告流式展示

建议：

- 通过请求体中的 `stream: true` 开启 SSE
- 最终仍输出结构化结果事件
- 中间 token 流用于提升体验

## 6. 任务型接口

## 6.1 单餐分析

`POST /api/meal/analyze`

请求示例：

```json
{
  "meal_text": "两个鸡蛋、一杯无糖豆浆、两片全麦面包",
  "meal_type": "breakfast"
}
```

响应示例：

```json
{
  "success": true,
  "data": {
    "parsed_items": [
      { "name": "鸡蛋", "amount": "2个" },
      { "name": "无糖豆浆", "amount": "1杯" },
      { "name": "全麦面包", "amount": "2片" }
    ],
    "nutrition_summary": {
      "calories": 360,
      "protein_g": 24,
      "fat_g": 14,
      "carbs_g": 31
    },
    "risk_flags": [],
    "suggestions": [
      "这份早餐蛋白质比较充足，适合减脂期。"
    ]
  }
}
```

## 6.2 记录一餐

`POST /api/meal/log`

请求示例：

```json
{
  "date": "2026-04-11",
  "meal_type": "breakfast",
  "meal_text": "两个鸡蛋、一杯无糖豆浆、两片全麦面包",
  "analysis_result": {
    "calories": 360,
    "protein_g": 24,
    "fat_g": 14,
    "carbs_g": 31
  }
}
```

响应示例：

```json
{
  "success": true,
  "data": {
    "meal_log_id": "ml_001",
    "daily_total": {
      "calories": 360,
      "protein_g": 24,
      "fat_g": 14,
      "carbs_g": 31
    }
  }
}
```

## 6.3 生成日计划 / 周计划

`POST /api/plan/generate`

请求示例：

```json
{
  "plan_type": "weekly",
  "constraints": {
    "budget_level": "medium",
    "cooking_effort": "low",
    "takeout_friendly": true
  }
}
```

响应示例：

```json
{
  "success": true,
  "data": {
    "plan_id": "wp_001",
    "daily_target": {
      "calories": 1550,
      "protein_g": 95
    },
    "days": []
  }
}
```

## 6.4 获取今日总结

`GET /api/report/daily?date=2026-04-11`

响应示例：

```json
{
  "success": true,
  "data": {
    "total_calories": 1780,
    "protein_g": 73,
    "fat_g": 58,
    "carbs_g": 190,
    "highlights": ["早餐蛋白质较好"],
    "issues": ["晚餐热量偏高"],
    "next_actions": ["明天晚餐减少含糖饮料"]
  }
}
```

## 6.5 获取周复盘

`GET /api/report/weekly?week_start=2026-04-06`

## 6.6 获取推荐问题 / 下一步动作

`POST /api/actions/recommend`

## 7. 查询与历史接口

## 7.1 获取饮食记录列表

`GET /api/meal/logs?date=2026-04-11`

## 7.2 获取计划详情

`GET /api/plan/:id`

## 7.3 获取会话状态

`GET /api/agent/session/:id`

返回：

- 当前意图
- 当前状态
- 缺失字段
- 最近一次结果摘要

## 8. 统一响应外层结构

建议所有接口统一包裹为：

```json
{
  "success": true,
  "data": {},
  "error": null,
  "trace_id": "trace_001"
}
```

失败示例：

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "INVALID_MEAL_INPUT",
    "message": "缺少有效餐食描述"
  },
  "trace_id": "trace_002"
}
```

## 9. 动作协议设计

主智能体和任务接口都建议使用统一动作结构。

```json
{
  "type": "save_meal_log",
  "label": "记录这餐",
  "payload": {
    "meal_type": "lunch"
  }
}
```

常见动作类型建议：

- `save_meal_log`
- `generate_alternative_meal`
- `generate_daily_plan`
- `generate_weekly_plan`
- `adjust_plan`
- `view_daily_report`
- `fill_profile`
- `answer_follow_up`

## 10. 前后端职责边界

前端负责：

- 页面展示
- 用户输入
- 动作按钮承接
- 会话态 UI 管理

后端负责：

- 主智能体运行
- 工具调用
- 规则计算
- 记忆读写
- 数据持久化

前端不要承担：

- 复杂规则判断
- 大量数据推导
- 任务状态机核心逻辑

## 11. 第一阶段建议优先实现的接口

建议首批优先做：

- `GET /api/profile`
- `POST /api/profile`
- `POST /api/agent/message`
- `POST /api/meal/analyze`
- `POST /api/meal/log`
- `POST /api/plan/generate`
- `GET /api/report/daily`
- `GET /api/meal/logs`

## 12. 结论

前后端接口不应只围绕“聊天消息”设计，而应围绕“任务与状态”设计。

这也是为什么主智能体统一入口和显式任务接口需要并存。
