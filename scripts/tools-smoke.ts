import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type {
  AdjustMealPlanResult,
  AnalyzeMealResult,
  DailySummaryResult,
  GetMealLogsResult,
  GetUserProfileResult,
  MealPlanResult,
  RecommendNextActionsResult,
  SaveMealLogResult,
  UpdateUserProfileResult,
} from "@/lib/shared/types/tool-results";

const dbPath = join(tmpdir(), "health-agent-tools-smoke.sqlite");
rmSync(dbPath, { force: true });
process.env.HEALTH_AGENT_DB_PATH = dbPath;

async function main() {
  const { evaluateMealRules } = await import("@/lib/rules/engine/evaluate-meal-rules");
  const { evaluatePlanRules } = await import("@/lib/rules/engine/evaluate-plan-rules");
  const { evaluateSummaryRules } = await import("@/lib/rules/engine/evaluate-summary-rules");
  const { createDefaultToolRegistry } = await import("@/lib/tools/registry/default-registry");
  const registry = createDefaultToolRegistry();

  await registry
    .get<
      { user_id: string; profile_patch: Record<string, unknown> },
      UpdateUserProfileResult
    >("update_user_profile")
    .invoke(
    {
      user_id: "tool_demo_user",
      profile_patch: {
        age: 31,
        sex: "female",
        height_cm: 164,
        weight_kg: 60,
        goal: "fat_loss",
        activity_level: "light",
        diet_preference: "balanced",
        health_tags: ["high_blood_pressure", "mild_high_uric_acid"],
        avoid_foods: ["sugary_drinks"],
        allergies: [],
        daily_calorie_target: 1600,
      },
    },
    { user_id: "tool_demo_user" },
  );

  const profileResult = await registry
    .get<{ user_id: string }, GetUserProfileResult>("get_user_profile")
    .invoke(
    { user_id: "tool_demo_user" },
    { user_id: "tool_demo_user" },
  );

  const analysisResult = await registry
    .get<
      {
        user_id: string;
        meal_text: string;
        meal_type: "lunch";
        context: { goal?: string | null; health_tags?: string[] };
      },
      AnalyzeMealResult
    >("analyze_meal_text")
    .invoke(
    {
      user_id: "tool_demo_user",
      meal_text: "午餐吃了麻辣烫、牛肉、青菜、粉丝，还有一杯可乐",
      meal_type: "lunch",
      context: {
        goal: profileResult.profile?.goal ?? null,
        health_tags: profileResult.profile?.health_tags ?? [],
      },
    },
    { user_id: "tool_demo_user" },
  );

  const mealRuleResult = evaluateMealRules({
    task_type: "meal_analysis",
    meal_type: "lunch",
    profile: profileResult.profile,
    nutrition_summary: analysisResult.nutrition_summary,
    parsed_items: analysisResult.parsed_items,
  });

  const saveResult = await registry
    .get<Record<string, unknown>, SaveMealLogResult>("save_meal_log")
    .invoke(
    {
      user_id: "tool_demo_user",
      date: "2026-04-11",
      meal_type: "lunch",
      meal_text: "午餐吃了麻辣烫、牛肉、青菜、粉丝，还有一杯可乐",
      parsed_items: analysisResult.parsed_items,
      nutrition_summary: analysisResult.nutrition_summary,
      analysis_confidence: analysisResult.analysis_confidence,
      source: "tools_smoke",
      confirmed_by_user: true,
    },
    { user_id: "tool_demo_user" },
  );

  const logsResult = await registry
    .get<{ user_id: string; date_from: string; date_to: string }, GetMealLogsResult>(
      "get_meal_logs",
    )
    .invoke(
    {
      user_id: "tool_demo_user",
      date_from: "2026-04-11",
      date_to: "2026-04-11",
    },
    { user_id: "tool_demo_user" },
  );

  const summaryResult = await registry
    .get<{ user_id: string; date: string }, DailySummaryResult>("generate_daily_summary")
    .invoke(
    { user_id: "tool_demo_user", date: "2026-04-11" },
    { user_id: "tool_demo_user" },
  );

  const summaryRuleResult = evaluateSummaryRules({
    task_type: "daily_summary",
    profile: profileResult.profile,
    nutrition_summary: summaryResult.summary.nutrition_summary,
  });

  const dailyPlanResult = await registry
    .get<Record<string, unknown>, MealPlanResult>("generate_daily_plan")
    .invoke(
    {
      user_id: "tool_demo_user",
      date: "2026-04-12",
      profile: profileResult.profile,
    },
    { user_id: "tool_demo_user" },
  );

  const weeklyPlanResult = await registry
    .get<Record<string, unknown>, MealPlanResult>("generate_weekly_plan")
    .invoke(
    {
      user_id: "tool_demo_user",
      start_date: "2026-04-14",
      profile: profileResult.profile,
    },
    { user_id: "tool_demo_user" },
  );

  const adjustedPlanResult = await registry
    .get<
      {
        user_id: string;
        source_plan: MealPlanResult["plan"];
        adjustment_patch: {
          simplify: true;
          increase_protein: true;
        };
      },
      AdjustMealPlanResult
    >("adjust_meal_plan")
    .invoke(
    {
      user_id: "tool_demo_user",
      source_plan: weeklyPlanResult.plan,
      adjustment_patch: {
        simplify: true,
        increase_protein: true,
      },
    },
    { user_id: "tool_demo_user" },
  );

  const planRuleResult = evaluatePlanRules({
    task_type: "meal_plan_generation",
    profile: profileResult.profile,
    nutrition_summary: {
      calories:
        dailyPlanResult.plan.days[0]?.daily_estimated_calories ??
        dailyPlanResult.plan.daily_calorie_target ??
        0,
      protein_g:
        dailyPlanResult.plan.days[0]?.daily_estimated_protein_g ??
        dailyPlanResult.plan.daily_protein_target ??
        0,
      fat_g: 40,
      carbs_g: 150,
    },
  });

  const actionsResult = await registry
    .get<Record<string, unknown>, RecommendNextActionsResult>("recommend_next_actions")
    .invoke(
    {
      intent: "meal_analysis",
      risk_flags: mealRuleResult.risk_flags,
      can_save_meal: true,
      can_generate_plan: true,
    },
    { user_id: "tool_demo_user" },
  );

  console.log(
    JSON.stringify(
      {
        profile: profileResult,
        analysis: analysisResult,
        meal_rules: mealRuleResult,
        saved_log: saveResult,
        logs: logsResult,
        summary: summaryResult,
        summary_rules: summaryRuleResult,
        daily_plan: dailyPlanResult,
        weekly_plan: weeklyPlanResult,
        adjusted_plan: adjustedPlanResult,
        plan_rules: planRuleResult,
        actions: actionsResult,
        registered_tools: registry.list(),
      },
      null,
      2,
    ),
  );
}

void main();
