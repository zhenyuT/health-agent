# 食品健康智能体第一阶段开发边界文档

## 1. 文档目标

本文档用于把第一阶段 MVP 的开发边界定死，避免在实现开始后范围持续膨胀。

重点回答：

- 第一阶段到底做哪些能力
- 哪些节点、工具、规则必须做
- 哪些内容明确不做

## 2. 第一阶段总目标

第一阶段不是做“完整健康平台”，而是做一个可演示、可验证、可闭环的食品健康智能体 MVP。

第一阶段必须形成这条闭环：

`建档 -> 提问/分析 -> 记录 -> 今日总结 -> 明日建议`

如果某项能力不能增强这条闭环，就不应该进入第一阶段。

## 3. 第一阶段必须交付的核心能力

必须做：

- 健康档案录入与读取
- 饮食问答
- 单餐分析
- 饮食记录
- 今日总结
- 一天或一周饮食计划生成

建议但不强制首批做满：

- 推荐下一步动作
- 简单行为教练式建议

## 4. 第一阶段不做的内容

明确不做：

- 复杂多智能体协作
- 图像识别与拍照识别
- 包装食品 OCR
- 外卖平台直连
- 可穿戴设备接入
- 开放式插件市场
- MCP 作为核心运行机制
- 大规模知识库和复杂 RAG
- PostgreSQL / Redis 部署
- 多租户和权限系统

## 5. 第一阶段固定技术边界

- 主编排：`LangGraph`
- 模型与工具抽象：`LangChain`
- 数据库：`SQLite`
- 工作记忆与会话缓存：`本地文件`
- 规则系统：`程序规则优先`
- 食物库：`当前先 mock 接口，后续接真实数据`

## 6. 第一阶段固定节点

第一阶段 LangGraph 主图只做以下节点：

- `load_context`
- `identify_intent`
- `check_required_info`
- `run_tools`
- `evaluate_rules`
- `format_response`
- `write_memory`
- `finalize`
- `error_handler`

第一阶段不做：

- 独立子图拆分
- 人工审核节点
- 多 Agent 协作节点

## 7. 第一阶段固定意图

首批只支持以下意图：

- `profile_update`
- `food_qa`
- `meal_analysis`
- `meal_logging`
- `daily_summary`
- `meal_plan_generation`
- `fallback_general`

第一阶段暂不做：

- `weekly_review`
- `meal_plan_adjustment`
- `behavior_coaching`

可以在响应中表现出“轻教练风格”，但不作为独立复杂任务流。

## 8. 第一阶段固定工具

必须实现的工具：

- `get_user_profile`
- `update_user_profile`
- `analyze_meal_text`
- `save_meal_log`
- `get_meal_logs`
- `generate_daily_summary`
- `generate_daily_plan`
- `generate_weekly_plan`
- `recommend_next_actions`

第一阶段可选工具：

- `retrieve_knowledge`

前提：

- 只服务解释型问答
- 不引入复杂知识库工程

第一阶段不做的工具：

- 图像识别工具
- OCR 工具
- 外部平台接入工具
- MCP 外部工具适配器

## 9. 第一阶段固定规则

第一阶段必须实现的规则：

- 极端低热量限制
- 高糖饮料提醒
- 高钠提醒
- 高油高热量提醒
- 蛋白质不足提醒
- 减脂目标冲突提醒
- 控糖标签下含糖提醒
- 高血压标签下高钠提醒
- 高尿酸标签下高嘌呤提醒

第一阶段可暂缓的规则：

- 连续多周行为趋势规则
- 复杂可执行性评分
- 个性化规则权重学习

## 10. 第一阶段固定数据范围

必须持久化的数据：

- 用户档案
- 饮食记录
- 食物项拆分结果
- 计划结果
- 今日总结
- 会话状态
- 工具日志
- 规则日志

第一阶段可先文件化的数据：

- 工作记忆
- 会话缓存

## 11. 第一阶段固定接口范围

必须优先实现：

- `GET /api/profile`
- `POST /api/profile`
- `POST /api/agent/message`
- `POST /api/meal/analyze`
- `POST /api/meal/log`
- `POST /api/plan/generate`
- `GET /api/report/daily`
- `GET /api/meal/logs`

第一阶段暂不实现：

- 周复盘接口
- MCP 接入接口
- Skill 管理接口
- 知识库管理接口

## 12. 第一阶段验收标准

满足以下条件即可认为第一阶段范围完成：

- 用户可以建立健康档案
- 用户可以输入一餐描述并获得营养分析
- 用户可以把分析结果保存为饮食记录
- 用户可以查看当日总结
- 用户可以生成饮食计划
- 主智能体返回结构化响应
- 规则系统能稳定输出风险标记

## 13. 范围控制规则

如果后续有人想把新功能加入第一阶段，必须先回答两个问题：

1. 它是否增强了“建档 -> 分析 -> 记录 -> 总结”的主闭环？
2. 它是否会引入新的中间件或显著提高系统复杂度？

只要这两点中有一点答案不理想，就不应进入第一阶段。

## 14. 结论

第一阶段的目标不是做大而全，而是做出一个结构正确、闭环清晰、可继续演进的食品健康智能体底座。
> 历史说明
>
> 本文档描述的是早期基于 `LangGraph` 的 MVP 范围控制，不代表当前聊天主链路实现。
> 当前实现基线请优先参考 `PROJECT_DOCUMENTATION_INDEX.md` 与 `LANGGRAPH_RUNTIME_DESIGN.md`。
