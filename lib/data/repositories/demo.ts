import { getDatabase } from "@/lib/data/db/client";
import {
  AgentSessionRepository,
  DailySummaryRepository,
  MealLogRepository,
  MealPlanRepository,
  ProfileRepository,
  UserRepository,
} from "@/lib/data/repositories";

export function runRepositorySmokeDemo() {
  const database = getDatabase();

  const userRepository = new UserRepository(database);
  const profileRepository = new ProfileRepository(database);
  const mealLogRepository = new MealLogRepository(database);
  const dailySummaryRepository = new DailySummaryRepository(database);
  const mealPlanRepository = new MealPlanRepository(database);
  const agentSessionRepository = new AgentSessionRepository(database);

  const user = userRepository.upsert({
    id: "demo_user",
    nickname: "Demo User",
  });

  const profile = profileRepository.saveCurrent(
    user.id,
    {
      age: 29,
      sex: "female",
      height_cm: 165,
      weight_kg: 58,
      goal: "fat_loss",
      activity_level: "light",
      diet_preference: "balanced",
      allergies: [],
      avoid_foods: ["sugary_drinks"],
      health_tags: ["mild_high_uric_acid"],
      daily_calorie_target: 1650,
      notes: "stage-b smoke test",
    },
    "smoke_test",
  );

  const mealLog = mealLogRepository.create({
    user_id: user.id,
    log_date: "2026-04-11",
    meal_type: "lunch",
    meal_text: "鸡胸肉、米饭、青菜",
    source: "smoke_test",
    analysis_confidence: "medium",
    nutrition_summary: {
      calories: 520,
      protein_g: 36,
      fat_g: 12,
      carbs_g: 58,
      fiber_g: 5,
      sodium_mg: 480,
    },
    confirmed_by_user: true,
    items: [
      { food_name: "鸡胸肉", amount_text: "150g", confidence: 0.91 },
      { food_name: "米饭", amount_text: "1碗", confidence: 0.88 },
    ],
  });

  const summary = dailySummaryRepository.create({
    user_id: user.id,
    summary_date: "2026-04-11",
    nutrition_summary: {
      calories: 520,
      protein_g: 36,
      fat_g: 12,
      carbs_g: 58,
      fiber_g: 5,
      sodium_mg: 480,
    },
    highlights: ["蛋白质充足"],
    issues: ["蔬菜仍可增加"],
    next_actions: ["晚餐补一份高纤维蔬菜"],
    summary_text: "今日午餐整体较均衡。",
  });

  const plan = mealPlanRepository.create({
    user_id: user.id,
    plan_type: "daily",
    start_date: "2026-04-12",
    end_date: "2026-04-12",
    goal: "fat_loss",
    source: "smoke_test",
    days: [
      {
        plan_date: "2026-04-12",
        breakfast: [{ name: "鸡蛋" }, { name: "燕麦" }],
        lunch: [{ name: "鸡胸肉沙拉" }],
        dinner: [{ name: "豆腐蔬菜汤" }],
        snack: [{ name: "无糖酸奶" }],
        daily_estimated_calories: 1450,
        daily_estimated_protein_g: 95,
        notes: "示例计划",
      },
    ],
  });

  const session = agentSessionRepository.create({
    user_id: user.id,
    current_state: "intent_identified",
    current_intent: "meal_analysis",
    last_user_message: "我今天午饭吃了什么算健康吗？",
  });

  agentSessionRepository.createRuleLog({
    user_id: user.id,
    session_id: session.id,
    task_type: "meal_analysis",
    target_type: "meal_log",
    target_id: mealLog?.id ?? null,
    input_snapshot: { meal_log_id: mealLog?.id ?? null },
    risk_flags: ["protein_ok"],
    severity: "low",
    warnings: [],
    adjustments: ["晚餐继续补蔬菜"],
  });

  agentSessionRepository.createToolLog({
    user_id: user.id,
    session_id: session.id,
    tool_name: "analyze_meal_text",
    trace_id: "trace_smoke_001",
    request_payload: { meal_text: "鸡胸肉、米饭、青菜" },
    response_payload: { calories: 520 },
    success: true,
    error_code: null,
    latency_ms: 42,
  });

  return {
    user,
    profile,
    profile_versions: profileRepository.listVersions(user.id),
    meal_log: mealLog,
    daily_total: mealLogRepository.getDailyTotals(user.id, "2026-04-11"),
    summary,
    plan,
    session,
    rule_logs: agentSessionRepository.listRuleLogsBySession(session.id),
    tool_logs: agentSessionRepository.listToolLogsBySession(session.id),
  };
}
