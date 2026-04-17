import type { RuleDefinition } from "@/lib/rules/engine/rule-types";

export const goalRules: RuleDefinition[] = [
  {
    id: "high_calorie_for_goal",
    evaluate(context) {
      if (context.profile?.goal === "fat_loss" && context.nutrition_summary.calories >= 800) {
        return {
          risk_flags: ["high_calorie_for_goal"],
          severity: "medium",
          warnings: ["这份结果对减脂目标偏重。"],
          adjustments: ["优先减少油脂和精制碳水占比。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "low_protein_for_goal",
    evaluate(context) {
      if (
        (context.profile?.goal === "fat_loss" || context.profile?.goal === "muscle_gain") &&
        context.nutrition_summary.protein_g < 20
      ) {
        return {
          risk_flags: ["low_protein_for_goal"],
          severity: "medium",
          warnings: ["蛋白质偏低，不利于当前目标。"],
          adjustments: ["增加鸡蛋、鸡胸肉、豆制品或无糖酸奶。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
];
