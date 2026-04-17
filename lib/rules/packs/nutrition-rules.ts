import type { RuleDefinition } from "@/lib/rules/engine/rule-types";

export const nutritionRules: RuleDefinition[] = [
  {
    id: "high_sugar_drink",
    evaluate(context) {
      if (context.parsed_items?.some((item) => item.sugary_drink)) {
        return {
          risk_flags: ["high_sugar_drink"],
          severity: "medium",
          warnings: ["这餐包含含糖饮料，容易额外抬高热量和糖负担。"],
          adjustments: ["优先换成无糖饮品或白水。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "high_sodium",
    evaluate(context) {
      if (
        (context.nutrition_summary.sodium_mg ?? 0) >= 1200 ||
        context.parsed_items?.some((item) => item.high_sodium)
      ) {
        return {
          risk_flags: ["high_sodium"],
          severity: "medium",
          warnings: ["这份结果钠偏高。"],
          adjustments: ["减少重口汤底、酱料或加工食品。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "high_fat",
    evaluate(context) {
      if (context.nutrition_summary.fat_g >= 30) {
        return {
          risk_flags: ["high_fat"],
          severity: "medium",
          warnings: ["这份结果脂肪偏高。"],
          adjustments: ["优先减少炸物、重油炒菜或奶油类饮品。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
  {
    id: "low_protein",
    evaluate(context) {
      if (context.nutrition_summary.protein_g < 20) {
        return {
          risk_flags: ["low_protein"],
          severity: "low",
          warnings: ["蛋白质偏低，饱腹感和营养结构都不够理想。"],
          adjustments: ["补一份鸡蛋、鸡胸肉、牛肉或豆制品。"],
          safe_to_continue: true,
        };
      }

      return null;
    },
  },
];
