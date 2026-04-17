import type { RuleDefinition } from "@/lib/rules/engine/rule-types";

export const safetyRules: RuleDefinition[] = [
  {
    id: "unsafe_low_calorie",
    evaluate(context) {
      if (
        context.task_type === "meal_plan_generation" &&
        context.nutrition_summary.calories > 0 &&
        context.nutrition_summary.calories < 1200
      ) {
        return {
          risk_flags: ["unsafe_low_calorie"],
          severity: "high",
          warnings: ["计划热量过低，不适合作为稳定执行方案。"],
          adjustments: ["将每日计划热量提高到更合理区间。"],
          safe_to_continue: false,
        };
      }

      return null;
    },
  },
];
