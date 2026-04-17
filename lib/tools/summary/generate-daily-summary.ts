import { getDatabase } from "@/lib/data/db/client";
import { DailySummaryRepository } from "@/lib/data/repositories/daily-summary-repository";
import { MealLogRepository } from "@/lib/data/repositories/meal-log-repository";
import type { DailySummaryResult } from "@/lib/shared/types/tool-results";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const generateDailySummaryTool: ToolDefinition<
  { user_id: string; date: string },
  DailySummaryResult
> = {
  name: "generate_daily_summary",
  description: "基于当日饮食记录聚合生成日报。",
  async invoke(input) {
    const database = getDatabase();
    const mealRepository = new MealLogRepository(database);
    const summaryRepository = new DailySummaryRepository(database);

    const logs = mealRepository.listByDateRange(input.user_id, input.date, input.date);
    const totals = mealRepository.getDailyTotals(input.user_id, input.date);
    const highlights: string[] = [];
    const issues: string[] = [];
    const nextActions: string[] = [];

    if (totals.protein_g >= 70) highlights.push("今日蛋白质摄入相对充足");
    if (totals.calories > 1800) issues.push("今日总热量偏高");
    if (totals.fiber_g < 20) issues.push("今日纤维偏低");
    if (logs.length < 3) nextActions.push("如果还有未记录餐次，建议补记以提升总结准确度");
    if (totals.fiber_g < 20) nextActions.push("下一餐补一份深色蔬菜或豆类");
    if (totals.protein_g < 60) nextActions.push("下一餐优先补高蛋白食物");

    const summary = summaryRepository.create({
      user_id: input.user_id,
      summary_date: input.date,
      nutrition_summary: totals,
      highlights,
      issues,
      next_actions: nextActions,
      summary_text:
        issues.length === 0
          ? "今天整体饮食比较稳定，可以继续保持当前节奏。"
          : `今天的主要问题是${issues.join("、")}。`,
    });

    return { summary };
  },
};
