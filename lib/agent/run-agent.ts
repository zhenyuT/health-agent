import {
  buildResponsesRequestBody,
  requestModelResponse,
  type ResponseToolDefinition,
} from "@/lib/ai/openai-client";
import type { InternalLlmRequest, ResponsesLoopItem } from "@/lib/ai/internal-llm";
import { createTraceEvent, type AgentTraceEvent } from "@/lib/agent/trace";
import type { AgentIntent, ConversationTurn } from "@/lib/agent/types";
import { getDatabase } from "@/lib/data/db/client";
import { AgentMessageRepository } from "@/lib/data/repositories/agent-message-repository";
import { MealLogRepository } from "@/lib/data/repositories/meal-log-repository";
import { ProfileRepository } from "@/lib/data/repositories/profile-repository";
import { StrategyPreferenceRepository } from "@/lib/data/repositories/strategy-preference-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { SessionService } from "@/lib/agent/session/session-service";
import { isDebugEnabled } from "@/lib/shared/utils/debug";
import { addDays, todayDate } from "@/lib/shared/utils/date";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";
import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import type { ToolRegistry } from "@/lib/tools/registry/tool-registry";
import type { MealType, UserProfile } from "@/lib/shared/types/domain";
import type {
  AnalyzeMealResult,
  MealPlanAdjustmentPatch,
  ProposeProfileUpdateResult,
} from "@/lib/shared/types/tool-results";

type LoopToolCall = {
  name: string;
  arguments?: Record<string, unknown>;
};

type LoopFinalResponse = {
  type: "final";
  intent: AgentIntent | null;
  status: "success" | "need_more_info";
  answer: string;
  data?: Record<string, unknown>;
  memory_suggestions?: Array<{
    key: "user_identity" | "strategy_preferences";
    value: Record<string, unknown>;
  }>;
};

type ToolResultRecord = {
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
};

type AgentEventMeta = {
  event_type?: string;
  [key: string]: unknown;
};

type WorkflowResponse = {
  intent: AgentIntent | null;
  status: "success" | "need_more_info";
  answer: string;
  data: Record<string, unknown>;
  pending_confirmations: PendingConfirmation[];
  memory_suggestions: Array<{
    key: "user_identity" | "strategy_preferences";
    value: Record<string, unknown>;
  }>;
  risk_flags: string[];
  actions: [];
  trace?: AgentTraceEvent[];
};

type WorkflowResult = {
  session_id: string;
  response: WorkflowResponse;
  long_term_memory: Record<string, unknown>;
  trace: AgentTraceEvent[];
};

export class AgentWorkflowError extends Error {
  constructor(
    message: string,
    readonly session_id: string,
    readonly trace: AgentTraceEvent[],
  ) {
    super(message);
    this.name = "AgentWorkflowError";
  }
}

class ToolArgumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolArgumentError";
  }
}

type RunAgentCallbacks = {
  onTrace?: (event: AgentTraceEvent) => void;
  onStatus?: (message: string, detail?: Record<string, unknown>) => void;
};

type ResponseOutputItem = {
  id?: string;
  type?: string;
  call_id?: string;
  name?: string;
  arguments?: string;
};

const MAX_LOOP_ITERATIONS = 6;
const LOOP_VISIBLE_TOOL_NAMES = new Set([
  "get_user_profile",
  "propose_profile_update",
  "update_user_profile",
  "analyze_meal_text",
  "save_meal_log",
  "get_meal_logs",
  "generate_daily_summary",
  "generate_weekly_review",
  "generate_daily_plan",
  "generate_weekly_plan",
  "adjust_meal_plan",
]);

const SUPPORTED_AGENT_INTENTS = new Set<AgentIntent>([
  "profile_update",
  "food_qa",
  "meal_analysis",
  "meal_logging",
  "daily_summary",
  "weekly_review",
  "meal_plan_generation",
  "fallback_general",
]);

const LOOP_SYSTEM_PROMPT = [
  "你是健康饮食智能体的唯一决策器。你需要基于完整对话历史、运行时上下文和工具结果决定下一步。",
  "优先依据 messages 中的原始对话历史理解当前请求；context 只提供结构化辅助信息，不是历史摘要。",
  "context.long_term_memory 表示系统中最新已确认的长期用户事实，例如昵称和策略偏好。",
  "如果历史对话里出现与 long_term_memory 冲突的旧信息，优先以 long_term_memory 为准，不要被旧会话内容误导。",
  "当前用户消息里如果明确提出要修改昵称、偏好或档案，这表示用户正在发起更新请求；在系统确认并写入前，不应把该请求当成已经持久化的既有事实。",
  "当需要调用工具时，直接使用提供的 function tools，不要把工具调用写成 JSON 文本。",
  "当已经可以结束时，你的文本输出必须是 JSON，不要输出解释，不要输出 Markdown 代码块。",
  "结束时输出：",
  '{"type":"final","intent":"meal_plan_generation","status":"success","answer":"...","data":{},"memory_suggestions":[]}',
  "规则：",
  "1. 用户当前消息必须结合完整历史理解，尤其是短句、代词、省略回复；但涉及长期用户事实冲突时，以 context.long_term_memory 为准。",
  "2. 信息不足时，不要编造；输出 final，status=need_more_info，并给出明确追问。",
  "3. 只有在工具真的能补充信息时才调用工具；避免重复调用已得到结果的工具。",
  "4. 当用户要更新昵称、健康档案或偏好时，只有在用户已经明确给出具体值时，才可以调用 propose_profile_update 生成待确认提案。",
  "5. 如果信息不足，例如用户只说“修改昵称”但没有给出新昵称，先追问，不要调用 propose_profile_update，也不要伪造占位值。",
  "6. 普通聊天中不要直接调用 update_user_profile 来写入档案；资料更新应先通过 propose_profile_update，等用户在前端确认后再提交。",
  "7. 一旦已经成功调用 propose_profile_update 生成确认卡片，final answer 只需简短提示用户查看并确认卡片。",
  "8. memory_suggestions 只用于建议记住 user_identity 或 strategy_preferences，value 必须是对象；信息不足时必须返回空数组，不能使用占位符或推测值。",
  "9. data 只放本轮对用户有价值的结构化结果；没有就返回 {}。",
  "10. save_meal_log 只能使用当前对话中已经明确提供的 meal_text、meal_type、date，且需要先获得 analyze_meal_text 结果。",
  "11. adjust_meal_plan 必须显式提供 source_plan 和 adjustment_patch；如果当前上下文不足以恢复结构化 source_plan，就先追问或改用生成新计划。",
  "12. 如果工具返回 error.code=MISSING_ARGUMENT，请先追问用户或改正参数，不要重复提交同样的工具调用。",
  "13. 不允许输出兜底寒暄或通用能力介绍来掩盖不确定性。",
].join("\n");

function extractJsonObject(text: string) {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");

  if (start < 0 || end < start) {
    throw new Error(`模型输出不是有效 JSON: ${text}`);
  }

  return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
}

function normalizeMealType(value: unknown): MealType | undefined {
  return value === "breakfast" || value === "lunch" || value === "dinner" || value === "snack"
    ? value
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function buildEventMessage(turn: ConversationTurn) {
  const meta = isRecord(turn.meta) ? (turn.meta as AgentEventMeta) : {};
  const lines = ["Conversation Event", `content: ${turn.content}`];

  if (typeof meta.event_type === "string" && meta.event_type.trim()) {
    lines.push(`event_type: ${meta.event_type.trim()}`);
  }

  const detail = Object.fromEntries(Object.entries(meta).filter(([key]) => key !== "event_type"));
  if (Object.keys(detail).length > 0) {
    lines.push(`details:\n${JSON.stringify(detail, null, 2)}`);
  }

  return lines.join("\n");
}

function isPendingConfirmation(value: unknown): value is PendingConfirmation {
  return (
    isRecord(value) &&
    value.kind === "profile_update" &&
    (value.domain === "user_identity" ||
      value.domain === "health_profile" ||
      value.domain === "strategy_preferences") &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.message === "string" &&
    Array.isArray(value.affected_fields) &&
    value.affected_fields.every((item) => typeof item === "string") &&
    isRecord(value.patch) &&
    value.status === "pending"
  );
}

function normalizeIntent(value: unknown): AgentIntent {
  return typeof value === "string" && SUPPORTED_AGENT_INTENTS.has(value as AgentIntent)
    ? (value as AgentIntent)
    : "fallback_general";
}

function normalizeMemorySuggestions(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (
      item,
    ): item is {
      key: "user_identity" | "strategy_preferences";
      value: Record<string, unknown>;
    } =>
      isRecord(item) &&
      (item.key === "user_identity" || item.key === "strategy_preferences") &&
      isRecord(item.value),
  );
}

function parseLoopFinalResponse(text: string): LoopFinalResponse {
  const parsed = extractJsonObject(text);

  if (parsed.type !== "final") {
    throw new Error(`模型返回了未知 type: ${String(parsed.type)}`);
  }

  if (typeof parsed.answer !== "string" || !parsed.answer.trim()) {
    throw new Error("模型 final 输出缺少 answer。");
  }

  return {
    type: "final",
    intent: normalizeIntent(parsed.intent),
    status: parsed.status === "need_more_info" ? "need_more_info" : "success",
    answer: parsed.answer.trim(),
    data: isRecord(parsed.data) ? parsed.data : {},
    memory_suggestions: normalizeMemorySuggestions(parsed.memory_suggestions),
  };
}

function extractFunctionCalls(output: ResponseOutputItem[]) {
  return output
    .filter(
      (item): item is ResponseOutputItem & {
        type: "function_call";
        call_id: string;
        name: string;
        arguments?: string;
      } =>
        item.type === "function_call" &&
        typeof item.call_id === "string" &&
        typeof item.name === "string",
    )
    .map((item) => ({
      call_id: item.call_id,
      name: item.name,
      arguments: item.arguments,
    }));
}

function extractResponseText(response: {
  output_text?: string;
  output?: Array<{
    content?: Array<{ type?: string; text?: string }>;
  }>;
}) {
  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }

  const text = response.output
    ?.flatMap((item) => item.content ?? [])
    .map((item) => (typeof item.text === "string" ? item.text : ""))
    .join("")
    .trim();

  return text ?? "";
}

function deriveResponseData(finalData: Record<string, unknown>, toolResults: ToolResultRecord[]) {
  if (Object.keys(finalData).length > 0) {
    return finalData;
  }

  const latest = toolResults.at(-1)?.result;
  if (!isRecord(latest)) {
    return {};
  }

  if (isRecord(latest.plan)) {
    return latest.plan;
  }
  if (isRecord(latest.summary)) {
    return latest.summary;
  }
  if (isRecord(latest.review)) {
    return latest.review;
  }
  if (isRecord(latest.meal_log)) {
    return latest;
  }
  if (isPendingConfirmation(latest.confirmation)) {
    return {};
  }

  return latest;
}

function collectPendingConfirmations(toolResults: ToolResultRecord[]) {
  return toolResults
    .flatMap((item) => {
      if (item.name !== "propose_profile_update" || !isRecord(item.result)) {
        return [];
      }

      const confirmation = (item.result as unknown as ProposeProfileUpdateResult).confirmation;
      return isPendingConfirmation(confirmation) ? [confirmation] : [];
    })
    .filter(
      (confirmation, index, array) =>
        array.findIndex((item) => item.id === confirmation.id) === index,
    );
}

function buildLongTermMemoryView(memory: Record<string, unknown>) {
  const nextMemory: Record<string, unknown> = {};

  if (isRecord(memory.user_identity)) {
    nextMemory.user_identity = memory.user_identity;
  }

  if (isRecord(memory.strategy_preferences)) {
    nextMemory.strategy_preferences = memory.strategy_preferences;
  }

  return nextMemory;
}

function buildPersistentLongTermMemory(input: {
  nickname?: string | null;
  strategyPreferences:
    | {
        prefers_short_answers: boolean;
        prefers_simple_meals: boolean;
        budget_sensitive: boolean;
        prefers_takeout_solutions: boolean;
        preferred_meal_style: string | null;
        dislikes_strict_control: boolean;
      }
    | null;
}) {
  return buildLongTermMemoryView({
    user_identity: input.nickname ? { nickname: input.nickname } : undefined,
    strategy_preferences: input.strategyPreferences
      ? {
          prefers_short_answers: input.strategyPreferences.prefers_short_answers,
          prefers_simple_meals: input.strategyPreferences.prefers_simple_meals,
          budget_sensitive: input.strategyPreferences.budget_sensitive,
          prefers_takeout_solutions: input.strategyPreferences.prefers_takeout_solutions,
          preferred_meal_style: input.strategyPreferences.preferred_meal_style,
          dislikes_strict_control: input.strategyPreferences.dislikes_strict_control,
        }
      : undefined,
  });
}

function buildProfileView(profile: UserProfile | null) {
  if (!profile) {
    return null;
  }

  return {
    age: profile.age,
    sex: profile.sex,
    height_cm: profile.height_cm,
    weight_kg: profile.weight_kg,
    goal: profile.goal,
    activity_level: profile.activity_level,
    diet_preference: profile.diet_preference,
    allergies: profile.allergies,
    avoid_foods: profile.avoid_foods,
    health_tags: profile.health_tags,
    daily_calorie_target: profile.daily_calorie_target,
    notes: profile.notes,
  };
}

async function loadConversationContext(input: { user_id: string; session_id: string }) {
  const database = getDatabase();
  const profileRepository = new ProfileRepository(database);
  const messageRepository = new AgentMessageRepository(database);
  const mealLogRepository = new MealLogRepository(database);
  const strategyPreferenceRepository = new StrategyPreferenceRepository(database);
  const userRepository = new UserRepository(database);
  const sessionService = new SessionService();
  const today = todayDate();
  const persistedLongTermMemory = await sessionService.getLongTermMemory(input.session_id);
  const recentMessages = messageRepository
    .listBySessionId(input.session_id)
    .filter(
      (item): item is typeof item & { role: "user" | "assistant" | "event" } =>
        item.role === "user" || item.role === "assistant" || item.role === "event",
    )
    .map<ConversationTurn>((item) => ({
      role: item.role,
      content: item.content,
      meta: item.meta,
      created_at: item.created_at,
    }));
  const user = userRepository.findById(input.user_id);
  const strategyPreferences = strategyPreferenceRepository.findByUserId(input.user_id);
  const recentLogs = mealLogRepository.listByDateRange(input.user_id, today, today);
  const persistentLongTermMemory = buildPersistentLongTermMemory({
    nickname: user?.nickname ?? null,
    strategyPreferences,
  });

  return {
    profile: profileRepository.findCurrentByUserId(input.user_id),
    long_term_memory: buildLongTermMemoryView({
      ...persistedLongTermMemory,
      ...persistentLongTermMemory,
    }),
    conversation_history: recentMessages,
    recent_behavior_summary: {
      meals_logged_today: recentLogs.length,
      latest_meal_type: recentLogs[0]?.meal_type ?? null,
    },
  };
}

function listLoopTools(toolRegistry: ToolRegistry) {
  return toolRegistry
    .list()
    .filter((tool) => LOOP_VISIBLE_TOOL_NAMES.has(tool.name))
    .map<ResponseToolDefinition>((tool) => ({
      type: "function",
      name: tool.name,
      description: tool.description,
      parameters: (tool.input_schema as Record<string, unknown> | null) ?? {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      strict: false,
    }));
}

function requireStringArg(args: Record<string, unknown>, key: string) {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new ToolArgumentError(`工具参数缺失: ${key}`);
  }

  return value.trim();
}

function normalizeAdjustmentPatch(value: unknown): MealPlanAdjustmentPatch | null {
  if (!isRecord(value)) {
    return null;
  }

  const patch: MealPlanAdjustmentPatch = {};

  if (value.simplify === true) {
    patch.simplify = true;
  }
  if (value.reduce_calories === true) {
    patch.reduce_calories = true;
  }
  if (value.increase_protein === true) {
    patch.increase_protein = true;
  }
  if (value.increase_vegetables === true) {
    patch.increase_vegetables = true;
  }
  if (value.takeout_friendly === true) {
    patch.takeout_friendly = true;
  }
  if (Array.isArray(value.notes_for_regeneration)) {
    const notes = value.notes_for_regeneration
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
    if (notes.length > 0) {
      patch.notes_for_regeneration = notes;
    }
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

function buildLoopRequest(input: {
  message: string;
  profile: UserProfile | null;
  long_term_memory: Record<string, unknown>;
  conversation_history: ConversationTurn[];
  recent_behavior_summary: Record<string, unknown>;
}): InternalLlmRequest {
  return {
    instructions: LOOP_SYSTEM_PROMPT,
    context: {
      profile: buildProfileView(input.profile),
      long_term_memory: input.long_term_memory,
      recent_behavior_summary: input.recent_behavior_summary,
    },
    messages: [
      ...input.conversation_history.map((message) => ({
        role: message.role === "event" ? "developer" : message.role,
        content: message.role === "event" ? buildEventMessage(message) : message.content,
      })),
      {
        role: "user",
        content: input.message,
      },
    ],
  };
}

async function invokeLoopTool(input: {
  registry: ToolRegistry;
  tool_call: LoopToolCall;
  user_id: string;
  session_id: string;
  profile: UserProfile | null;
  tool_results: ToolResultRecord[];
}) {
  const args = isRecord(input.tool_call.arguments) ? input.tool_call.arguments : {};
  const tool = input.registry.get<unknown, unknown>(input.tool_call.name);
  const latestAnalysis = input.tool_results
    .map((item) => item.result)
    .reverse()
    .find((item): item is AnalyzeMealResult => isRecord(item) && Array.isArray(item.parsed_items)) ?? null;

  switch (input.tool_call.name) {
    case "get_user_profile":
      return tool.invoke({ user_id: input.user_id }, { user_id: input.user_id, session_id: input.session_id });
    case "propose_profile_update": {
      const domain =
        args.domain === "user_identity" ||
        args.domain === "health_profile" ||
        args.domain === "strategy_preferences"
          ? args.domain
          : null;
      const patch = isRecord(args.patch) ? args.patch : null;
      const affectedFields = Array.isArray(args.affected_fields)
        ? args.affected_fields.filter(
            (item): item is string => typeof item === "string" && item.trim().length > 0,
          )
        : [];

      if (!domain) {
        throw new ToolArgumentError("工具参数缺失: domain");
      }
      if (!patch) {
        throw new ToolArgumentError("工具参数缺失: patch");
      }
      if (affectedFields.length === 0) {
        throw new ToolArgumentError("工具参数缺失: affected_fields");
      }

      return tool.invoke(
        {
          domain,
          patch,
          affected_fields: affectedFields,
          title: typeof args.title === "string" ? args.title : undefined,
          message: typeof args.message === "string" ? args.message : undefined,
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    }
    case "update_user_profile":
      return tool.invoke(
        {
          user_id: input.user_id,
          profile_patch: isRecord(args.profile_patch) ? args.profile_patch : {},
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "analyze_meal_text":
      return tool.invoke(
        {
          user_id: input.user_id,
          meal_text: requireStringArg(args, "meal_text"),
          meal_type: normalizeMealType(args.meal_type),
          context: {
            goal: input.profile?.goal ?? null,
            health_tags: input.profile?.health_tags ?? [],
          },
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "save_meal_log": {
      if (!latestAnalysis) {
        throw new ToolArgumentError("save_meal_log 需要先在本轮获得 analyze_meal_text 的结果");
      }

      const date = typeof args.date === "string" ? args.date : todayDate();
      const mealText = requireStringArg(args, "meal_text");
      const mealType = normalizeMealType(args.meal_type) ?? latestAnalysis.detected_meal_type;
      if (!mealType) {
        throw new ToolArgumentError("工具参数缺失: meal_type");
      }

      return tool.invoke(
        {
          user_id: input.user_id,
          date,
          meal_text: mealText,
          meal_type: mealType,
          parsed_items: latestAnalysis.parsed_items,
          nutrition_summary: latestAnalysis.nutrition_summary,
          analysis_confidence: latestAnalysis.analysis_confidence,
          confirmed_by_user: true,
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    }
    case "get_meal_logs":
      return tool.invoke(
        {
          user_id: input.user_id,
          date_from: typeof args.date_from === "string" ? args.date_from : todayDate(),
          date_to: typeof args.date_to === "string" ? args.date_to : todayDate(),
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "generate_daily_summary":
      return tool.invoke(
        {
          user_id: input.user_id,
          date: typeof args.date === "string" ? args.date : todayDate(),
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "generate_weekly_review":
      return tool.invoke(
        {
          user_id: input.user_id,
          week_start_date: typeof args.week_start_date === "string" ? args.week_start_date : addDays(todayDate(), -6),
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "generate_daily_plan":
      return tool.invoke(
        {
          user_id: input.user_id,
          date: typeof args.date === "string" ? args.date : todayDate(),
          profile: input.profile,
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "generate_weekly_plan":
      return tool.invoke(
        {
          user_id: input.user_id,
          start_date: typeof args.start_date === "string" ? args.start_date : todayDate(),
          profile: input.profile,
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    case "adjust_meal_plan": {
      const sourcePlan = isRecord(args.source_plan) ? args.source_plan : null;
      const adjustmentPatch = normalizeAdjustmentPatch(args.adjustment_patch);
      if (!sourcePlan) {
        throw new ToolArgumentError("工具参数缺失: source_plan");
      }
      if (!adjustmentPatch) {
        throw new ToolArgumentError("工具参数缺失: adjustment_patch");
      }

      return tool.invoke(
        {
          user_id: input.user_id,
          source_plan: sourcePlan,
          adjustment_patch: adjustmentPatch,
        },
        { user_id: input.user_id, session_id: input.session_id },
      );
    }
    default:
      throw new Error(`Loop 中不支持工具 ${input.tool_call.name}`);
  }
}

export async function runAgentWorkflow(
  input: {
    user_id: string;
    session_id?: string;
    message: string;
  },
  callbacks: RunAgentCallbacks = {},
): Promise<WorkflowResult> {
  const sessionService = new SessionService();
  const session = sessionService.ensureSession(input.user_id, input.session_id);
  const debugMode = isDebugEnabled();
  const trace: AgentTraceEvent[] = [];
  const pushTrace = (event: AgentTraceEvent) => {
    if (!debugMode) {
      return;
    }

    trace.push(event);
    callbacks.onTrace?.(event);
  };

  try {
    const context = await loadConversationContext({
      user_id: input.user_id,
      session_id: session.id,
    });
    const toolRegistry = createDefaultToolRegistry();
    const tools = listLoopTools(toolRegistry);
    const initialTrace = createTraceEvent({
      iteration: 0,
      type: "load_context",
      payload: {
        conversation_history: context.conversation_history,
        long_term_memory: context.long_term_memory,
        available_tools: tools,
      },
    });
    pushTrace(initialTrace);
    callbacks.onStatus?.("正在加载完整会话历史并准备决策");

    const toolResults: ToolResultRecord[] = [];
    let finalResponse: LoopFinalResponse | null = null;
    const loopRequest = buildLoopRequest({
      message: input.message,
      profile: context.profile,
      long_term_memory: context.long_term_memory,
      conversation_history: context.conversation_history,
      recent_behavior_summary: context.recent_behavior_summary,
    });
    let loopItems: ResponsesLoopItem[] = [];

    for (let iteration = 1; iteration <= MAX_LOOP_ITERATIONS; iteration += 1) {
      const modelInput = {
        ...loopRequest,
        loop_items: loopItems,
        tools,
      } satisfies InternalLlmRequest;
      const compiledRequest = buildResponsesRequestBody(modelInput);

      pushTrace(
        createTraceEvent({
          iteration,
          type: "model_request",
          payload: {
            request: compiledRequest,
            logical_request: modelInput,
          },
        }),
      );
      callbacks.onStatus?.("正在让模型决定下一步", { iteration });

      const response = await requestModelResponse(modelInput);
      const outputItems = Array.isArray(response.output) ? (response.output as ResponseOutputItem[]) : [];
      const functionCalls = extractFunctionCalls(outputItems);

      pushTrace(
        createTraceEvent({
          iteration,
          type: "model_response",
          payload: {
            response,
          },
        }),
      );

      if (functionCalls.length === 0) {
        const rawText = extractResponseText(response);
        const parsed = parseLoopFinalResponse(rawText);
        finalResponse = parsed;
        pushTrace(
          createTraceEvent({
            iteration,
            type: "loop_completed",
            payload: {
              final_response: parsed,
            },
          }),
        );
        break;
      }

      callbacks.onStatus?.("模型请求调用工具", {
        iteration,
        tools: functionCalls.map((item) => item.name),
      });

      const toolOutputMessages: ResponsesLoopItem[] = [];
      for (const toolCall of functionCalls) {
        let parsedArgs: Record<string, unknown> = {};
        if (typeof toolCall.arguments === "string" && toolCall.arguments.trim()) {
          const candidate = JSON.parse(toolCall.arguments) as unknown;
          parsedArgs = isRecord(candidate) ? candidate : {};
        }

        pushTrace(
          createTraceEvent({
            iteration,
            type: "tool_call_started",
            payload: {
              name: toolCall.name,
              arguments: parsedArgs,
              call_id: toolCall.call_id,
            },
          }),
        );

        try {
          const result = await invokeLoopTool({
            registry: toolRegistry,
            tool_call: {
              name: toolCall.name,
              arguments: parsedArgs,
            },
            user_id: input.user_id,
            session_id: session.id,
            profile: context.profile,
            tool_results: toolResults,
          });

          toolResults.push({
            name: toolCall.name,
            arguments: parsedArgs,
            result,
          });
          toolOutputMessages.push({
            type: "function_call_output",
            call_id: toolCall.call_id,
            output: JSON.stringify(result),
          });

          pushTrace(
            createTraceEvent({
              iteration,
              type: "tool_call_completed",
              payload: {
                name: toolCall.name,
                arguments: parsedArgs,
                call_id: toolCall.call_id,
                result,
              },
            }),
          );
        } catch (error) {
          if (error instanceof ToolArgumentError) {
            const result = {
              error: {
                code: "MISSING_ARGUMENT",
                message: error.message,
              },
            };
            toolResults.push({
              name: toolCall.name,
              arguments: parsedArgs,
              result,
            });
            toolOutputMessages.push({
              type: "function_call_output",
              call_id: toolCall.call_id,
              output: JSON.stringify(result),
            });
            pushTrace(
              createTraceEvent({
                iteration,
                type: "tool_call_failed",
                payload: {
                  name: toolCall.name,
                  arguments: parsedArgs,
                  call_id: toolCall.call_id,
                  error: error.message,
                },
              }),
            );
            continue;
          }

          pushTrace(
            createTraceEvent({
              iteration,
              type: "tool_call_failed",
              payload: {
                name: toolCall.name,
                arguments: parsedArgs,
                call_id: toolCall.call_id,
                error: error instanceof Error ? error.message : "未知工具错误",
              },
            }),
          );
          throw error;
        }
      }

      loopItems = [
        ...loopItems,
        ...outputItems,
        ...toolOutputMessages,
      ];
    }

    if (!finalResponse) {
      throw new Error(`Agent loop 在 ${MAX_LOOP_ITERATIONS} 轮内没有得到 final 响应。`);
    }

    const pendingConfirmations = collectPendingConfirmations(toolResults);
    const nextLongTermMemory = context.long_term_memory;

    const response: WorkflowResponse = {
      intent: finalResponse.intent,
      status: finalResponse.status,
      answer: finalResponse.answer,
      data: deriveResponseData(finalResponse.data ?? {}, toolResults),
      pending_confirmations: pendingConfirmations,
      memory_suggestions: finalResponse.memory_suggestions ?? [],
      risk_flags: [],
      actions: [],
      ...(debugMode ? { trace } : {}),
    };

    await sessionService.updateSession(session.id, {
      intent: finalResponse.intent,
      status: finalResponse.status === "need_more_info" ? "awaiting_required_info" : "completed",
      user_message: input.message,
      answer: response.answer,
    });

    return {
      session_id: session.id,
      response,
      long_term_memory: nextLongTermMemory,
      trace,
    };
  } catch (error) {
    pushTrace(
      createTraceEvent({
        iteration: trace.at(-1)?.iteration ?? 0,
        type: "loop_error",
        payload: {
          error: error instanceof Error ? error.message : "未知错误",
        },
      }),
    );
    await sessionService.updateSession(session.id, {
      status: "failed",
      user_message: input.message,
    });
    throw new AgentWorkflowError(
      error instanceof Error ? error.message : "未知错误",
      session.id,
      trace,
    );
  }
}
