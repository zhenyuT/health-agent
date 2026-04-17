# 食品健康智能体数据库与数据模型设计文档

## 1. 文档目标

本文档用于定义食品健康智能体在第一阶段和后续阶段的核心数据模型。

设计目标：

- 支撑用户档案、饮食记录、计划、复盘、记忆系统和规则系统
- 兼顾 MVP 落地与后续扩展
- 让主智能体、工具层、规则层和前端界面都能共享一致的数据结构

## 2. 数据设计原则

### 2.1 用户档案与行为数据分离

稳定的健康档案和高频变化的饮食行为应拆开存储，避免互相污染。

### 2.2 结构化优先

凡是会被规则系统、统计系统、日报周报使用的数据，应优先结构化，而不是只存原始文本。

### 2.3 原始输入保留

所有用户自然语言输入、食物分析前文本、AI 输出摘要都建议保留原文，便于回溯与调试。

### 2.4 支持分层记忆

数据库模型要能落地：

- 静态健康记忆
- 行为记忆
- 策略偏好记忆
- 工作记忆

### 2.5 支持演进

第一阶段可从关系型数据库起步，后续视需要增加向量库和分析型存储。

## 3. 推荐存储架构

建议第一阶段采用：

- `SQLite` 作为主业务库
- `本地文件` 作为短期工作记忆和会话缓存
- 向量库后置，可在知识库阶段引入

原因：

- SQLite 足够支撑第一阶段的单机 MVP
- 本地文件更适合在当前阶段降低中间件复杂度
- 后续正式阶段再平滑升级到 PostgreSQL 和 Redis

正式阶段建议升级为：

- `PostgreSQL` 作为主业务库
- `Redis` 作为短期工作记忆和会话缓存
- 向量库按知识库规模择机引入

## 4. 核心实体总览

建议首批核心实体包括：

- `users`
- `health_profiles`
- `profile_versions`
- `meal_logs`
- `meal_log_items`
- `daily_summaries`
- `weekly_reviews`
- `meal_plans`
- `meal_plan_days`
- `agent_sessions`
- `agent_long_term_memory`
- `behavior_memory_snapshots`
- `strategy_preferences`
- `rule_evaluation_logs`
- `tool_call_logs`
- `knowledge_documents`

## 4.1 领域模型设计图

下面这张领域模型图比单看表结构更容易理解系统中的核心对象关系。

```mermaid
classDiagram
    class User {
      +id
      +nickname
      +locale
      +timezone
    }

    class HealthProfile {
      +id
      +user_id
      +goal
      +activity_level
      +diet_preference
      +health_tags
      +daily_calorie_target
    }

    class StrategyPreference {
      +id
      +user_id
      +prefers_simple_meals
      +budget_sensitive
      +prefers_takeout_solutions
    }

    class MealLog {
      +id
      +user_id
      +log_date
      +meal_type
      +meal_text
      +estimated_calories
    }

    class MealLogItem {
      +id
      +meal_log_id
      +food_name
      +amount_text
      +calories
      +confidence
    }

    class MealPlan {
      +id
      +user_id
      +plan_type
      +start_date
      +end_date
      +goal
    }

    class MealPlanDay {
      +id
      +meal_plan_id
      +plan_date
      +breakfast_json
      +lunch_json
      +dinner_json
      +snack_json
    }

    class DailySummary {
      +id
      +user_id
      +summary_date
      +total_calories
      +summary_text
    }

    class WeeklyReview {
      +id
      +user_id
      +week_start_date
      +review_text
    }

    class AgentSession {
      +id
      +user_id
      +current_intent
      +current_state
      +session_status
    }

    class AgentLongTermMemory {
      +id
      +session_id
      +memory_key
      +memory_value_json
      +expires_at
    }

    class BehaviorMemorySnapshot {
      +id
      +user_id
      +snapshot_date
      +takeout_ratio
      +heavy_dinner_frequency
    }

    class RuleEvaluationLog {
      +id
      +user_id
      +session_id
      +task_type
      +risk_flags_json
    }

    class ToolCallLog {
      +id
      +user_id
      +session_id
      +tool_name
      +trace_id
    }

    class KnowledgeDocument {
      +id
      +doc_type
      +title
      +scope
    }

    User "1" --> "1" HealthProfile : 拥有当前档案
    User "1" --> "1" StrategyPreference : 拥有策略偏好
    User "1" --> "many" MealLog : 产生
    MealLog "1" --> "many" MealLogItem : 拆分为
    User "1" --> "many" MealPlan : 生成
    MealPlan "1" --> "many" MealPlanDay : 包含
    User "1" --> "many" DailySummary : 生成
    User "1" --> "many" WeeklyReview : 生成
    User "1" --> "many" AgentSession : 发起
    AgentSession "1" --> "many" AgentLongTermMemory : 持有
    User "1" --> "many" BehaviorMemorySnapshot : 聚合为
    AgentSession "1" --> "many" RuleEvaluationLog : 产生
    AgentSession "1" --> "many" ToolCallLog : 产生
    KnowledgeDocument ..> AgentSession : 为问答与解释提供上下文
```

从领域关系上看，可以把系统理解为四个核心域：

- `用户状态域`：用户、健康档案、策略偏好
- `饮食行为域`：饮食记录、食物项、行为记忆快照
- `决策输出域`：计划、日总结、周复盘
- `智能体运行域`：会话、长期记忆缓存、规则日志、工具日志

## 5. 用户与健康档案

## 5.1 users

用于存储用户基础身份。

关键字段：

- `id`
- `nickname`
- `avatar_url`
- `locale`
- `timezone`
- `created_at`
- `updated_at`

## 5.2 health_profiles

用于存储当前生效的健康档案。

关键字段：

- `id`
- `user_id`
- `age`
- `sex`
- `height_cm`
- `weight_kg`
- `goal`
- `activity_level`
- `diet_preference`
- `allergies_json`
- `avoid_foods_json`
- `health_tags_json`
- `daily_calorie_target`
- `notes`
- `version`
- `created_at`
- `updated_at`

说明：

- 当前生效档案放在这张表中，便于读取
- SQLite 阶段可先用 TEXT 存 JSON 字符串；正式阶段迁移到 PostgreSQL 后可使用 JSONB

## 5.3 profile_versions

用于保留档案变更历史。

关键字段：

- `id`
- `user_id`
- `profile_version`
- `profile_snapshot_json`
- `source`
- `created_at`

用途：

- 回溯档案变化
- 分析某次建议使用的是哪个版本档案

## 6. 饮食记录模型

## 6.1 meal_logs

用于存储每一餐的主记录。

关键字段：

- `id`
- `user_id`
- `log_date`
- `meal_type`
- `meal_text`
- `source`
- `analysis_confidence`
- `estimated_calories`
- `protein_g`
- `fat_g`
- `carbs_g`
- `fiber_g`
- `sodium_mg`
- `confirmed_by_user`
- `created_at`
- `updated_at`

说明：

- `meal_text` 保留原始输入
- `source` 表示来自聊天、手动表单、图片识别等
- `confirmed_by_user` 用于标识是否确认过

## 6.2 meal_log_items

用于存储一餐中的拆分食物项。

关键字段：

- `id`
- `meal_log_id`
- `food_name`
- `food_code`
- `amount_text`
- `estimated_amount_value`
- `estimated_amount_unit`
- `cooking_method`
- `calories`
- `protein_g`
- `fat_g`
- `carbs_g`
- `fiber_g`
- `sodium_mg`
- `confidence`
- `matched_source`
- `created_at`

用途：

- 让食物分析更细粒度
- 支撑日后做替换建议、统计偏好、识别常吃食物

## 7. 计划与复盘模型

## 7.1 meal_plans

用于存储日计划或周计划。

关键字段：

- `id`
- `user_id`
- `plan_type`
- `start_date`
- `end_date`
- `goal`
- `constraints_json`
- `daily_calorie_target`
- `daily_protein_target`
- `plan_status`
- `source`
- `created_at`
- `updated_at`

## 7.2 meal_plan_days

用于存储计划中的每日内容。

关键字段：

- `id`
- `meal_plan_id`
- `plan_date`
- `breakfast_json`
- `lunch_json`
- `dinner_json`
- `snack_json`
- `daily_estimated_calories`
- `daily_estimated_protein_g`
- `notes`
- `created_at`

## 7.3 daily_summaries

用于存储日总结结果。

关键字段：

- `id`
- `user_id`
- `summary_date`
- `total_calories`
- `protein_g`
- `fat_g`
- `carbs_g`
- `fiber_g`
- `sodium_mg`
- `highlights_json`
- `issues_json`
- `next_actions_json`
- `summary_text`
- `created_at`

## 7.4 weekly_reviews

用于存储周复盘结果。

关键字段：

- `id`
- `user_id`
- `week_start_date`
- `week_end_date`
- `review_text`
- `trend_json`
- `issues_json`
- `next_actions_json`
- `created_at`

## 8. 记忆系统模型

## 8.1 strategy_preferences

用于存储策略偏好记忆。

关键字段：

- `id`
- `user_id`
- `prefers_short_answers`
- `prefers_simple_meals`
- `budget_sensitive`
- `prefers_takeout_solutions`
- `preferred_meal_style`
- `dislikes_strict_control`
- `updated_by`
- `created_at`
- `updated_at`

## 8.2 behavior_memory_snapshots

用于存储行为记忆快照。

关键字段：

- `id`
- `user_id`
- `snapshot_date`
- `late_night_snack_frequency`
- `takeout_ratio`
- `vegetable_intake_trend`
- `protein_intake_trend`
- `heavy_dinner_frequency`
- `logging_frequency`
- `common_foods_json`
- `summary_json`
- `created_at`

说明：

- 不建议把行为记忆全部做成实时字段
- 更适合周期性聚合成快照

## 8.3 agent_sessions

用于存储主智能体的会话级信息。

关键字段：

- `id`
- `user_id`
- `session_status`
- `current_intent`
- `current_state`
- `last_user_message`
- `last_agent_response`
- `created_at`
- `updated_at`

## 8.4 agent_long_term_memory

用于存储长期记忆缓存。

关键字段：

- `id`
- `session_id`
- `memory_key`
- `memory_value_json`
- `expires_at`
- `created_at`
- `updated_at`

适合存储：

- `user_identity`
- `strategy_preferences`
- 其他少量明确确认过的长期用户事实

MVP 存储建议：

- 这张表作为长期记忆缓存的数据库镜像预留
- 当前实现优先使用本地文件 long-term memory cache，未走这张表

## 9. 规则与工具观测模型

## 9.1 rule_evaluation_logs

用于记录规则系统的每次评估结果。

关键字段：

- `id`
- `user_id`
- `session_id`
- `task_type`
- `target_type`
- `target_id`
- `input_snapshot_json`
- `risk_flags_json`
- `severity`
- `warnings_json`
- `adjustments_json`
- `created_at`

用途：

- 调试规则系统
- 观察误判
- 支撑后续分析与优化

## 9.2 tool_call_logs

用于记录工具调用。

关键字段：

- `id`
- `user_id`
- `session_id`
- `tool_name`
- `trace_id`
- `request_json`
- `response_json`
- `success`
- `error_code`
- `latency_ms`
- `created_at`

## 10. 知识库模型

## 10.1 knowledge_documents

用于存储知识库文档元数据。

关键字段：

- `id`
- `doc_type`
- `title`
- `source`
- `scope`
- `content_text`
- `tags_json`
- `is_active`
- `created_at`
- `updated_at`

说明：

- 第一阶段可先只存文档主内容和标签
- 后续接入向量库时可增加切片表和 embedding 索引

## 11. 推荐枚举设计

建议首批统一枚举如下。

### 11.1 goal

- `fat_loss`
- `maintain`
- `muscle_gain`
- `healthy_eating`
- `blood_sugar_control`

### 11.2 meal_type

- `breakfast`
- `lunch`
- `dinner`
- `snack`

### 11.3 session_status

- `active`
- `waiting_user`
- `completed`
- `abandoned`

### 11.4 current_state

- `idle`
- `intent_identified`
- `awaiting_required_info`
- `tool_running`
- `rule_evaluating`
- `response_ready`
- `awaiting_user_action`
- `completed`

## 12. 第一阶段最小必需表

如果先做 MVP，不需要一次建完所有表。

建议第一阶段最小集合：

- `users`
- `health_profiles`
- `meal_logs`
- `meal_log_items`
- `meal_plans`
- `meal_plan_days`
- `daily_summaries`
- `strategy_preferences`
- `agent_sessions`
- `agent_long_term_memory`
- `rule_evaluation_logs`
- `tool_call_logs`

第一阶段工程实现建议：

- 主业务数据持久化到 SQLite
- 工作记忆和会话缓存同时落本地文件
- 若某些缓存性数据无需统计查询，可先不建表，只保留文件态

## 13. 第二阶段扩展表

建议第二阶段再加入：

- `profile_versions`
- `weekly_reviews`
- `behavior_memory_snapshots`
- `knowledge_documents`

第二阶段基础设施升级建议：

- 数据库从 SQLite 升级到 PostgreSQL
- 工作记忆与会话缓存从本地文件升级到 Redis
- 知识库规模变大后再引入向量检索能力

## 14. 结论

这个产品的数据模型不能只围绕“聊天消息”设计，而应围绕：

- 用户状态
- 饮食行为
- 工具结果
- 规则判断
- 任务状态

来设计。

这也是为什么数据库设计在这个产品里比普通聊天机器人更重要。
