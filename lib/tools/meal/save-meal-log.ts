import { getDatabase } from "@/lib/data/db/client";
import { MealLogRepository } from "@/lib/data/repositories/meal-log-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import type { SaveMealLogResult } from "@/lib/shared/types/tool-results";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const saveMealLogTool: ToolDefinition<
  {
    user_id: string;
    date: string;
    meal_type: "breakfast" | "lunch" | "dinner" | "snack";
    meal_text: string;
    parsed_items: Array<{
      name: string;
      amount_text: string;
      estimated_amount_value?: number | null;
      estimated_amount_unit?: string | null;
      confidence?: number | null;
      matched_source?: string | null;
      nutrition_summary?: SaveMealLogResult["meal_log"]["items"][number]["nutrition_summary"];
    }>;
    nutrition_summary: SaveMealLogResult["daily_total"];
    analysis_confidence?: string | null;
    source?: string;
    confirmed_by_user?: boolean;
  },
  SaveMealLogResult
> = {
  name: "save_meal_log",
  description: "保存单餐记录并返回当日累计。",
  async invoke(input) {
    const database = getDatabase();
    new UserRepository(database).upsert({ id: input.user_id });
    const repository = new MealLogRepository(database);

    const mealLog = repository.create({
      user_id: input.user_id,
      log_date: input.date,
      meal_type: input.meal_type,
      meal_text: input.meal_text,
      source: input.source ?? "tool_save",
      analysis_confidence: input.analysis_confidence ?? null,
      nutrition_summary: input.nutrition_summary,
      confirmed_by_user: input.confirmed_by_user ?? true,
      items: input.parsed_items.map((item) => ({
        food_name: item.name,
        amount_text: item.amount_text,
        estimated_amount_value: item.estimated_amount_value ?? null,
        estimated_amount_unit: item.estimated_amount_unit ?? null,
        confidence: item.confidence ?? null,
        matched_source: item.matched_source ?? null,
        nutrition_summary: item.nutrition_summary,
      })),
    });

    if (!mealLog) {
      throw new Error("Failed to save meal log");
    }

    return {
      meal_log: mealLog,
      daily_total: repository.getDailyTotals(input.user_id, input.date),
    };
  },
};
