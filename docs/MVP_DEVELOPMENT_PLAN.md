# 食品健康智能体第一阶段任务拆解与开发排期文档

## 1. 文档目标

本文档用于把第一阶段 MVP 从“设计完成”推进到“可以开始编码”的状态。

重点包括：

- 开发顺序
- 模块依赖关系
- 每阶段交付物
- 建议排期

> 历史说明
>
> 本文档反映的是早期基于 `LangGraph` 的 MVP 规划，不代表当前聊天主链路实现。
> 当前实现请优先参考：
> - `PROJECT_DOCUMENTATION_INDEX.md`
> - `AGENT_SYSTEM_DESIGN.md`
> - `LANGGRAPH_RUNTIME_DESIGN.md`

本文档默认基于当前已确定的 MVP 边界、LangGraph 架构和工程目录设计。

## 2. 第一阶段目标重申

第一阶段要完成的不是完整平台，而是一个可运行的最小闭环：

`建档 -> 单餐分析 -> 记录 -> 今日总结 -> 计划生成`

因此开发优先级应始终围绕这个闭环，而不是先追求页面数量或能力花样。

## 3. 开发原则

### 3.1 先打底座，再接页面

优先做：

- 数据结构
- 主图状态
- 工具协议
- 规则引擎

再做：

- API
- 页面交互

### 3.2 先做可跑通，再做可扩展

第一阶段先允许：

- 食物库部分 mock
- 知识库极简
- 工作记忆用本地文件

但核心接口和模块边界要从一开始就设计正确。

### 3.3 优先做主闭环

如果某项工作不直接服务主闭环，应排到后面。

## 4. 模块依赖关系

推荐按下面的依赖理解：

```text
数据模型
  -> Repository / 文件存储
    -> 工具层
      -> 规则层
        -> LangGraph 主图
          -> API
            -> 前端页面
```

补充说明：

- `Prompt` 和 `响应协议` 依赖于主图与工具协议
- `今日总结` 依赖于饮食记录已可用
- `计划生成` 可在主闭环完成后并行推进

## 5. 开发阶段拆分

建议拆成 6 个阶段。

## 5.1 阶段 A：工程底座

目标：

- 项目能跑
- 目录落定
- 最基本的数据和类型可用

任务：

- 初始化 Next.js + TypeScript + Tailwind
- 建立目录骨架
- 建立 SQLite 连接
- 建立本地文件缓存目录
- 定义共享类型
- 定义统一响应外层结构

交付物：

- 可运行项目骨架
- 数据访问基础模块
- 文件存储基础模块

建议优先级：

- 最高

## 5.2 阶段 B：数据与存储层

目标：

- 主业务数据可落库
- 会话与长期记忆缓存可落本地文件

任务：

- 实现用户与健康档案表
- 实现饮食记录和食物项表
- 实现计划表和日总结表
- 实现 Agent Session 表
- 实现 Tool / Rule 日志表
- 实现 long-term memory file store
- 实现 repository 层

交付物：

- SQLite schema
- Repository 层
- 文件长期记忆存储

依赖：

- 阶段 A

## 5.3 阶段 C：工具层与规则层

目标：

- 单餐分析、记录、总结、计划的核心能力可被调用

任务：

- 实现 `get_user_profile`
- 实现 `update_user_profile`
- 实现 `analyze_meal_text`
- 实现 `save_meal_log`
- 实现 `get_meal_logs`
- 实现 `generate_daily_summary`
- 实现 `generate_daily_plan`
- 实现 `generate_weekly_plan`
- 实现 `recommend_next_actions`
- 实现首批规则集

首批规则：

- 极端低热量限制
- 高糖饮料提醒
- 高钠提醒
- 高油高热量提醒
- 蛋白质不足提醒
- 减脂目标冲突提醒
- 控糖标签提醒
- 高血压标签提醒
- 高尿酸标签提醒

交付物：

- Tool Registry
- 可调用的业务工具
- Rule Engine MVP

依赖：

- 阶段 B

## 5.4 阶段 D：LangGraph 主图

目标：

- 主智能体能按状态流跑完整个任务链

任务：

- 实现 `AgentState`
- 实现 `load_context`
- 实现 `identify_intent`
- 实现 `check_required_info`
- 实现 `run_tools`
- 实现 `evaluate_rules`
- 实现 `format_response`
- 实现 `write_memory`
- 实现 `finalize`
- 实现 `error_handler`
- 实现 checkpoint 方案

交付物：

- 可执行主图
- 统一响应协议落地
- 可处理中断与补问

依赖：

- 阶段 C

## 5.5 阶段 E：API 层

目标：

- 外部页面和前端可真正调用后端能力

任务：

- 实现 `GET /api/profile`
- 实现 `POST /api/profile`
- 实现 `POST /api/agent/message`
- 实现 `POST /api/meal/analyze`
- 实现 `POST /api/meal/log`
- 实现 `POST /api/plan/generate`
- 实现 `GET /api/report/daily`
- 实现 `GET /api/meal/logs`

交付物：

- 全部 MVP 核心接口

依赖：

- 阶段 D

## 5.6 阶段 F：前端页面与闭环验收

目标：

- 用户能完整走通 MVP 闭环

任务：

- 首页
- 健康档案页
- 聊天 / 分析页
- 饮食计划页
- 今日总结页
- 记录入口和动作承接
- 联调
- 基础验收测试

交付物：

- 可演示的 MVP

依赖：

- 阶段 E

## 6. 建议开发顺序

如果按实际落地顺序，我建议严格按下面做：

1. 工程骨架与类型
2. SQLite schema 与 repository
3. 文件 long-term memory
4. 单餐分析工具
5. 记录工具
6. 今日总结工具
7. 规则引擎 MVP
8. LangGraph 主图
9. Agent 统一入口 API
10. 档案页与档案接口
11. 分析与记录页
12. 今日总结页
13. 计划生成工具与页面
14. 首页整合

原因：

- 单餐分析是整个系统最核心的价值点
- 记录和总结依赖分析
- 计划生成虽然重要，但不是主闭环的最底层能力

## 7. 任务颗粒度建议

为了便于开发和追踪，建议把任务拆成下面的粒度。

### 7.1 基础设施任务

- 建 SQLite client
- 建文件缓存工具
- 建共享类型定义
- 建统一响应工具

### 7.2 数据任务

- 建 health profile schema
- 建 meal log schema
- 建 meal log items schema
- 建 daily summary schema
- 建 plan schema
- 建 session schema

### 7.3 工具任务

- 做 meal text parser
- 做 food matcher mock
- 做 nutrition calculator
- 做 daily summary generator
- 做 weekly plan generator

### 7.4 智能体任务

- 做 intent router
- 做 required info checker
- 做 tool router
- 做 response formatter
- 做 memory writer

### 7.5 页面任务

- 做 profile form
- 做 meal analysis UI
- 做 meal log list UI
- 做 daily summary UI
- 做 weekly plan UI

## 8. 建议排期

如果按单人或小团队高密度推进，建议排期如下。

### 第 1 周

- 阶段 A
- 阶段 B

目标：

- 数据底座搭好

### 第 2 周

- 阶段 C

目标：

- 工具和规则层可运行

### 第 3 周

- 阶段 D
- 阶段 E

目标：

- 主图和接口打通

### 第 4 周

- 阶段 F

目标：

- 前端联调
- 完成 MVP 演示闭环

如果节奏更快，也可以压成 2 到 3 周，但不建议在第一阶段再并行扩功能。

## 9. 关键里程碑

建议设 4 个里程碑。

### M1 数据底座完成

标准：

- SQLite schema 可用
- repository 可读写
- long-term memory 文件存储可用

### M2 核心工具完成

标准：

- 单餐分析可运行
- 记录可落库
- 今日总结可生成
- 基础规则可输出风险标记

### M3 主智能体链路完成

标准：

- LangGraph 主图可运行
- Agent 统一入口可用
- 补问、分析、记录、总结链路可走通

### M4 MVP 可演示

标准：

- 页面联调完成
- 主闭环可走通
- 计划生成可展示

## 10. 风险点与控制

### 10.1 范围膨胀

风险：

- 一边开发一边加入新能力

控制：

- 严格以 [MVP_SCOPE_BOUNDARY.md](./MVP_SCOPE_BOUNDARY.md) 为准

### 10.2 过早引入中间件

风险：

- Redis、PostgreSQL、向量库提前进入

控制：

- 第一阶段坚持 SQLite + 本地文件

### 10.3 过度依赖 Prompt

风险：

- 规则和工具没有站住，就先靠模型硬回答

控制：

- 先完成工具层和规则层，再接主图

### 10.4 页面先行导致后端反复返工

风险：

- 先做 UI，后端协议不稳定

控制：

- 先定响应协议和 API，再做页面联调

## 11. 编码前最后确认清单

正式开始编码前，建议确认：

- 已接受 MVP 范围文档
- 已接受工程目录结构
- 已接受 SQLite + 本地文件基线
- 已接受 LangGraph 主图节点设计
- 已接受工具协议与响应协议

## 12. 结论

第一阶段最重要的不是“代码量”，而是按正确顺序把闭环搭起来。

这份排期文档的作用，就是把开发推进顺序定死，避免实现过程中再次发散。
