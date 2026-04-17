# Health Agent

一个围绕“饮食决策”展开的个人健康智能体 MVP。

它不是泛知识聊天机器人，也不是单纯的卡路里记录器。这个项目的目标，是把 `健康档案 -> 提问 -> 分析 -> 计划 -> 记录 -> 复盘 -> 优化` 串成一个可运行的闭环，让系统基于用户的目标、偏好和近期行为，持续给出更个性化、更可执行的饮食建议。

## 项目在解决什么问题

很多健康类产品只覆盖一个局部能力：

- 只能回答营养知识问题
- 只能做卡路里记录
- 只能给一份静态食谱

但真实用户面对的问题通常是连续的：

- 我今天这顿吃得合不合理？
- 现在想减脂，明天三餐怎么安排？
- 我已经连续几天外卖了，接下来怎么调整更现实？
- 系统能不能记住我的忌口、预算和执行习惯，不要每次都从头说？

这个项目想做的是一个“长期陪伴型饮食教练”，而不是一次性回答问题的聊天窗口。

## 这个项目现在能做什么

当前版本已经打通一条可演示的 MVP 链路，核心能力包括：

- 用户登录与注册，按用户隔离档案、记录、报告和会话
- 健康档案管理
  - 年龄、身高、体重、目标、活动量、饮食偏好、健康标签、忌口
  - 对话风格与饮食策略偏好，例如是否偏向简短回答、简单餐食、外卖方案、预算敏感
- 对话式饮食助手
  - 直接输入自然语言描述一餐
  - 让系统分析一餐、记录饮食、生成总结或继续追问
  - 完整会话历史和少量长期用户记忆共同参与上下文
- 饮食计划生成与调整
  - 支持单日计划和周计划
  - 支持在已有计划基础上做结构化调整
- 日报与周复盘
  - 聚合当天或当周记录，输出总结和下一步建议
- 调试可视化
  - `HEALTH_AGENT_DEBUG=1` 时，服务端打印 trace
  - 聊天页面内可查看 `Debug Trace`

## 典型使用流程

对于刚接触项目的人，可以把它理解成下面这条主流程：

1. 登录系统，创建或使用已有账户
2. 在“健康档案”里填写个人信息、目标和饮食偏好
3. 进入“聊天与分析”，直接输入一餐、一个问题，或者让系统给出行动建议
4. 需要更明确安排时，进入“饮食计划”生成单日或周计划
5. 当天结束后，在“今日总结”里查看汇总与复盘
6. 下次继续使用时，系统会结合档案、会话记录和 memory 提供连续建议

## 页面与功能对应关系

| 页面 | 作用 | 当前状态 |
| --- | --- | --- |
| `/login` | 登录 / 注册，管理用户会话 | 已可用 |
| `/chat` | 主智能体入口，支持对话、分析、记录、生成建议 | 已可用 |
| `/profile` | 维护健康档案与策略偏好 | 已可用 |
| `/plan` | 生成日计划 / 周计划，并对已有计划做调整 | 已可用 |
| `/report` | 生成当日总结和周复盘 | 已可用 |

默认首页 `/` 会在鉴权后直接跳转到 `/chat`。

## 运行截图

下面的截图用于帮助新同学快速建立直觉。截图基于本地开发环境。

![登录页](./docs/screenshots/login.png)

![聊天页](./docs/screenshots/chat.png)

## 当前技术基线

- 前端与 API：`Next.js 16 + React 19 + App Router`
- 模型调用：`OpenAI-compatible Responses API`
- 智能体运行时：`model-driven agent loop`
- 工具调用：`Responses API native function calling`
- 主业务数据库：`SQLite`
- 运行时目录：`~/.health-agent/`
- 长期记忆缓存：本地文件 long-term memory
- 调试能力：服务端 trace + 页面内 trace 面板

当前主链路是：

`Client -> /api/agent/message -> agent loop -> tool calls -> final response`

这意味着聊天页不是简单地把用户输入直接丢给模型，而是由主智能体根据意图选择工具、读取上下文、组合结果，再生成最终回答。

## 为什么这份 README 要特别强调“当前实现”

这个项目经历过早期方案迭代，部分文档文件名仍保留了历史命名。新同学需要优先理解“现在代码是怎么跑的”，而不是被历史设计混淆。

当前应采用的认知基线是：

- 主智能体：单主智能体
- 聊天运行时：`model-driven agent loop`
- 决策方式：模型主导，多轮 tool use
- 工具协议：`Responses API function calling`
- 数据存储：`SQLite + 本地长期记忆缓存`

不要再把当前实现理解成旧版 `LangGraph graph runtime`。

## 本地启动

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 后补齐至少一个有效的模型密钥：

```bash
OPENAI_API_KEY=your_api_key
OPENAI_BASE_URL=https://yz-api-xai.yingzi.com
OPENAI_MODEL=gpt-5-mini
HEALTH_AGENT_HOME=/absolute/path/to/.health-agent
HEALTH_AGENT_DB_PATH=/absolute/path/to/health-agent.sqlite
```

说明：

- `OPENAI_API_KEY` 必填
- `OPENAI_BASE_URL` 默认为 `https://yz-api-xai.yingzi.com`
- `OPENAI_MODEL` 默认为 `gpt-5-mini`
- `HEALTH_AGENT_HOME` 默认为 `~/.health-agent`
- `HEALTH_AGENT_DB_PATH` 默认位于 `HEALTH_AGENT_HOME/sqlite/health-agent.sqlite`

### 3. 启动开发环境

```bash
npm run dev
```

访问 `http://localhost:3000`。

如果你要从同一局域网的其他设备访问，也可以直接打开 `http://你的本机IP:3000`。
当前配置会在开发模式下自动放行本机网卡上的 IPv4 地址；如果你还需要额外的自定义域名或代理入口，可以在启动前设置：

```bash
NEXT_DEV_ALLOWED_ORIGINS=devbox.local,health-agent.test npm run dev
```

如果要查看服务端和页面内 trace：

```bash
HEALTH_AGENT_DEBUG=1 npm run dev
```

或者直接：

```bash
npm run dev:debug
```

## 默认演示账号

数据库迁移里会自动准备一个演示账号，便于本地快速体验：

- 账号：`tianzhenyu`
- 密码：`123`

这只适合本地开发和演示环境，不应照搬到正式环境。

## 常用命令

```bash
npm run dev
npm run dev:debug
npm run build
npm run lint
npm run db:check
npm run repo:smoke
npm run tools:smoke
npm run mvp:smoke
npm run agent:regression
```

## 运行时数据会放到哪里

- 运行时根目录：`~/.health-agent/`
- SQLite：`~/.health-agent/sqlite/health-agent.sqlite`
- session cache：`~/.health-agent/session-cache/`
- long-term memory：`~/.health-agent/long-term-memory/`
- 本地配置目录：`~/.health-agent/config/`

## 目录说明

```text
app/                  Next.js 页面与 Route Handlers
components/           页面组件与共享 UI
lib/agent/            agent loop、trace、会话与上下文装配
lib/tools/            工具定义与注册
lib/rules/            规则引擎与规则包
lib/memory/           长期记忆相关存储
lib/data/             SQLite 与 repository 基础设施
lib/nutrition/        食物匹配与营养计算
lib/shared/           共享类型、常量、工具函数
docs/                 产品、系统、接口、数据与工程文档
scripts/              smoke test、回归与诊断脚本
```

## 建议新人先看什么

如果你是第一次接触这个项目，建议按这个顺序看：

1. [README.md](/Users/tianzhenyu/data/apps/self/health-agent/README.md)
2. [PROJECT_DOCUMENTATION_INDEX.md](/Users/tianzhenyu/data/apps/self/health-agent/docs/PROJECT_DOCUMENTATION_INDEX.md)
3. [AGENT_PRODUCT_DESIGN.md](/Users/tianzhenyu/data/apps/self/health-agent/docs/AGENT_PRODUCT_DESIGN.md)
4. [AGENT_SYSTEM_DESIGN.md](/Users/tianzhenyu/data/apps/self/health-agent/docs/AGENT_SYSTEM_DESIGN.md)
5. [LANGGRAPH_RUNTIME_DESIGN.md](/Users/tianzhenyu/data/apps/self/health-agent/docs/LANGGRAPH_RUNTIME_DESIGN.md)
6. [ENGINEERING_MODULE_STRUCTURE.md](/Users/tianzhenyu/data/apps/self/health-agent/docs/ENGINEERING_MODULE_STRUCTURE.md)

补充说明：

- `LANGGRAPH_RUNTIME_DESIGN.md` 这个文件名保留了历史命名，但内容已经更新为当前 `agent loop runtime`
- 旧的 LangGraph / planner 相关文档主要用于回看历史设计，不代表当前代码实现

## 当前适合谁来用这份项目

这份仓库目前最适合下面几类人：

- 想验证“饮食健康 agent”产品闭环的产品 / 工程团队
- 想研究 `model-driven agent loop + native function calling` 的 AI 应用开发者
- 想把“用户档案、结构化工具、饮食记录、总结复盘”串成一个完整 MVP 的个人项目维护者

## 下一步仍待完善的地方

- 基于真实对话补更稳定的回归测试
- 收紧长期记忆策略
- 把聊天页中的结构化输出从裸 JSON 进一步升级为稳定 card 协议
- 扩充食物库与计划生成质量，而不只停留在 MVP mock 基线
