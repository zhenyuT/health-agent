import { getDatabase } from "@/lib/data/db/client";
import { MealPlanRepository } from "@/lib/data/repositories/meal-plan-repository";
import type { MealPlanResult } from "@/lib/shared/types/tool-results";
import type { UserProfile } from "@/lib/shared/types/domain";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

function buildDailyTemplate(profile: Partial<UserProfile>) {
  const goal = profile.goal ?? "weight_maintenance";
  if (goal === "fat_loss") {
    return {
      breakfast: [{ name: "鸡蛋" }, { name: "燕麦" }, { name: "无糖豆浆" }],
      lunch: [{ name: "鸡胸肉" }, { name: "米饭" }, { name: "青菜" }],
      dinner: [{ name: "豆腐蔬菜汤" }, { name: "青菜" }],
      snack: [{ name: "无糖酸奶" }],
      calories: 1500,
      protein: 95,
    };
  }

  return {
    breakfast: [{ name: "鸡蛋" }, { name: "全麦面包" }, { name: "无糖豆浆" }],
    lunch: [{ name: "牛肉" }, { name: "米饭" }, { name: "青菜" }],
    dinner: [{ name: "豆腐蔬菜汤" }, { name: "米饭" }],
    snack: [{ name: "无糖酸奶" }],
    calories: 1800,
    protein: 100,
  };
}

export const generateDailyPlanTool: ToolDefinition<
  { user_id: string; date: string; profile?: Partial<UserProfile> | null },
  MealPlanResult
> = {
  name: "generate_daily_plan",
  description: "生成单日饮食计划。",
  async invoke(input) {
    const template = buildDailyTemplate(input.profile ?? {});
    const repository = new MealPlanRepository(getDatabase());
    const plan = repository.create({
      user_id: input.user_id,
      plan_type: "daily",
      start_date: input.date,
      end_date: input.date,
      goal: input.profile?.goal ?? null,
      source: "tool_generate_daily_plan",
      daily_calorie_target: template.calories,
      daily_protein_target: template.protein,
      days: [
        {
          plan_date: input.date,
          breakfast: template.breakfast,
          lunch: template.lunch,
          dinner: template.dinner,
          snack: template.snack,
          daily_estimated_calories: template.calories,
          daily_estimated_protein_g: template.protein,
          notes: "MVP mock plan",
        },
      ],
    });

    if (!plan) {
      throw new Error("Failed to generate daily plan");
    }

    return { plan };
  },
};
