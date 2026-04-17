import { getDatabase } from "@/lib/data/db/client";
import { MealLogRepository } from "@/lib/data/repositories/meal-log-repository";
import { WeeklyReviewRepository } from "@/lib/data/repositories/weekly-review-repository";
import { addDays } from "@/lib/shared/utils/date";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";
import type { WeeklyReviewResult } from "@/lib/shared/types/tool-results";

export const generateWeeklyReviewTool: ToolDefinition<
  { user_id: string; week_start_date: string },
  WeeklyReviewResult
> = {
  name: "generate_weekly_review",
  description: "聚合一周饮食记录，生成周复盘。",
  async invoke(input) {
    const database = getDatabase();
    const mealRepository = new MealLogRepository(database);
    const weeklyReviewRepository = new WeeklyReviewRepository(database);

    const weekEndDate = addDays(input.week_start_date, 6);
    const logs = mealRepository.listByDateRange(input.user_id, input.week_start_date, weekEndDate);
    const total = logs.reduce(
      (acc, log) => ({
        calories: acc.calories + log.nutrition_summary.calories,
        protein_g: acc.protein_g + log.nutrition_summary.protein_g,
        fat_g: acc.fat_g + log.nutrition_summary.fat_g,
        carbs_g: acc.carbs_g + log.nutrition_summary.carbs_g,
      }),
      { calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
    );
    const dayCount = Math.max(1, new Set(logs.map((log) => log.log_date)).size);
    const avgCalories = Math.round(total.calories / dayCount);
    const issues: string[] = [];
    const nextActions: string[] = [];

    if (avgCalories > 1800) issues.push("本周平均热量偏高");
    if (total.protein_g / dayCount < 60) issues.push("本周平均蛋白摄入偏低");
    if (logs.length < 7) nextActions.push("下周尽量把每餐都记录下来，复盘会更可靠");
    nextActions.push("优先稳定早餐和午餐的蛋白来源");

    const review = weeklyReviewRepository.create({
      user_id: input.user_id,
      week_start_date: input.week_start_date,
      week_end_date: weekEndDate,
      review_text:
        issues.length > 0
          ? `本周主要问题是${issues.join("、")}。`
          : "本周整体饮食节奏比较稳定，可以继续保持。",
      trend: {
        days_logged: dayCount,
        average_calories: avgCalories,
        total_logs: logs.length,
      },
      issues,
      next_actions: nextActions,
    });

    return { review };
  },
};
