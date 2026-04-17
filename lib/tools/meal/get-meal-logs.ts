import { getDatabase } from "@/lib/data/db/client";
import { MealLogRepository } from "@/lib/data/repositories/meal-log-repository";
import type { GetMealLogsResult } from "@/lib/shared/types/tool-results";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const getMealLogsTool: ToolDefinition<
  { user_id: string; date_from: string; date_to: string },
  GetMealLogsResult
> = {
  name: "get_meal_logs",
  description: "获取指定日期范围的饮食记录。",
  async invoke(input) {
    const repository = new MealLogRepository(getDatabase());
    return {
      logs: repository.listByDateRange(input.user_id, input.date_from, input.date_to),
    };
  },
};
