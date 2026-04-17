import { getDatabase } from "@/lib/data/db/client";
import { MealPlanRepository } from "@/lib/data/repositories/meal-plan-repository";
import { addDays } from "@/lib/shared/utils/date";
import type { MealPlanResult } from "@/lib/shared/types/tool-results";
import type { UserProfile } from "@/lib/shared/types/domain";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const generateWeeklyPlanTool: ToolDefinition<
  { user_id: string; start_date: string; profile?: Partial<UserProfile> | null },
  MealPlanResult
> = {
  name: "generate_weekly_plan",
  description: "生成一周饮食计划。",
  async invoke(input) {
    const repository = new MealPlanRepository(getDatabase());
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = addDays(input.start_date, index);
      const isLightDay = index % 2 === 0;
      return {
        plan_date: date,
        breakfast: [{ name: "鸡蛋" }, { name: isLightDay ? "燕麦" : "全麦面包" }],
        lunch: [{ name: isLightDay ? "鸡胸肉" : "牛肉" }, { name: "米饭" }, { name: "青菜" }],
        dinner: [{ name: "豆腐蔬菜汤" }, { name: "青菜" }],
        snack: [{ name: "无糖酸奶" }],
        daily_estimated_calories: input.profile?.goal === "fat_loss" ? 1500 : 1750,
        daily_estimated_protein_g: 90,
        notes: "MVP weekly mock plan",
      };
    });

    const plan = repository.create({
      user_id: input.user_id,
      plan_type: "weekly",
      start_date: input.start_date,
      end_date: addDays(input.start_date, 6),
      goal: input.profile?.goal ?? null,
      source: "tool_generate_weekly_plan",
      daily_calorie_target: input.profile?.goal === "fat_loss" ? 1500 : 1750,
      daily_protein_target: 90,
      days,
    });

    if (!plan) {
      throw new Error("Failed to generate weekly plan");
    }

    return { plan };
  },
};
