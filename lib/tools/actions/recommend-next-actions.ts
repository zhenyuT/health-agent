import type { RecommendNextActionsResult } from "@/lib/shared/types/tool-results";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const recommendNextActionsTool: ToolDefinition<
  { intent: string; risk_flags?: string[]; can_save_meal?: boolean; can_generate_plan?: boolean },
  RecommendNextActionsResult
> = {
  name: "recommend_next_actions",
  description: "根据当前任务和风险标记推荐下一步动作。",
  async invoke(input) {
    const actions: RecommendNextActionsResult["actions"] = [];

    if (input.intent === "meal_analysis" && input.can_save_meal) {
      actions.push({ type: "save_meal_log", label: "记录这餐" });
    }
    if (input.risk_flags?.includes("high_sugar_drink")) {
      actions.push({ type: "replace_sugary_drink", label: "换成无糖饮品" });
    }
    if (input.intent === "daily_summary" && input.can_generate_plan) {
      actions.push({ type: "generate_daily_plan", label: "生成明日计划" });
    }
    if (actions.length === 0) {
      actions.push({ type: "continue_tracking", label: "继续记录饮食" });
    }

    return { actions };
  },
};
