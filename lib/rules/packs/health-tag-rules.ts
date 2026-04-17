import type { RuleDefinition } from "@/lib/rules/engine/rule-types";

export const healthTagRules: RuleDefinition[] = [
  {
    id: "blood_pressure_high_sodium",
    evaluate(context) {
      if (
        context.profile?.health_tags?.includes("high_blood_pressure") &&
        (context.nutrition_summary.sodium_mg ?? 0) >= 1000
      ) {
        return {
          risk_flags: ["blood_pressure_high_sodium"],
          severity: "high",
          warnings: ["高血压风险用户应避免这类高钠结果。"],
          adjustments: ["减少汤底和酱料，优先清淡烹调。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "blood_sugar_sugary_drink",
    evaluate(context) {
      if (
        context.profile?.health_tags?.includes("blood_sugar_control") &&
        context.parsed_items?.some((item) => item.sugary_drink)
      ) {
        return {
          risk_flags: ["blood_sugar_sugary_drink"],
          severity: "high",
          warnings: ["控糖标签下不适合含糖饮料。"],
          adjustments: ["改成无糖饮品，并减少精制甜食。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "high_uric_acid_high_purine",
    evaluate(context) {
      if (
        context.profile?.health_tags?.includes("mild_high_uric_acid") &&
        context.parsed_items?.some((item) => item.high_purine)
      ) {
        return {
          risk_flags: ["high_uric_acid_high_purine"],
          severity: "medium",
          warnings: ["高尿酸标签下要留意高嘌呤食物。"],
          adjustments: ["减少牛肉、动物内脏和浓汤频次。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
];
