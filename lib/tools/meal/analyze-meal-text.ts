import type { ToolDefinition } from "@/lib/tools/registry/tool-types";
import type { AnalyzeMealResult } from "@/lib/shared/types/tool-results";
import { calculateNutritionSummary } from "@/lib/nutrition/analysis/nutrition-calculator";
import { matchFoodEntry } from "@/lib/nutrition/food-catalog/food-matcher";
import { estimateAmountText } from "@/lib/nutrition/food-catalog/portion-estimator";

function detectMealType(mealText: string) {
  if (mealText.includes("早餐")) return "breakfast" as const;
  if (mealText.includes("午饭") || mealText.includes("午餐")) return "lunch" as const;
  if (mealText.includes("晚饭") || mealText.includes("晚餐")) return "dinner" as const;
  return null;
}

function splitMealText(mealText: string) {
  return mealText
    .split(/[、，,+和]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export const analyzeMealTextTool: ToolDefinition<
  {
    user_id: string;
    meal_text: string;
    meal_type?: "breakfast" | "lunch" | "dinner" | "snack";
    context?: { goal?: string | null; health_tags?: string[] };
  },
  AnalyzeMealResult
> = {
  name: "analyze_meal_text",
  description: "解析餐食文本，输出 mock 营养估算和不确定性说明。",
  async invoke(input) {
    const segments = splitMealText(input.meal_text);

    const parsedItems = segments.map((segment) => {
      const entry = matchFoodEntry(segment);
      if (!entry) {
        return {
          name: segment,
          amount_text: "1份",
          estimated_amount_value: 1,
          estimated_amount_unit: "份",
          confidence: 0.45,
          matched_source: "unmatched_mock",
          nutrition_summary: { calories: 120, protein_g: 4, fat_g: 3, carbs_g: 18 },
        };
      }

      return {
        name: entry.name,
        amount_text: estimateAmountText(segment, entry.default_amount_text),
        estimated_amount_value: entry.amount_value,
        estimated_amount_unit: entry.amount_unit,
        confidence: segment === entry.name ? 0.96 : 0.84,
        matched_source: "mock_food_catalog",
        nutrition_summary: entry.nutrition_summary,
        sugary_drink: entry.sugary_drink,
        high_sodium: entry.high_sodium,
        high_purine: entry.high_purine,
      };
    });

    const nutritionSummary = calculateNutritionSummary(
      parsedItems.map((item) => ({
        ...item,
        category: "mixed",
      })),
    );

    const uncertaintyNotes = parsedItems
      .filter((item) => item.confidence < 0.8)
      .map((item) => `${item.name} 未精确匹配，当前按通用食物估算。`);

    if (!segments.some((segment) => /\d/.test(segment))) {
      uncertaintyNotes.push("缺少明确份量信息，当前按默认份量估算。");
    }

    const averageConfidence =
      parsedItems.reduce((sum, item) => sum + item.confidence, 0) /
      Math.max(parsedItems.length, 1);

    return {
      parsed_items: parsedItems,
      nutrition_summary: nutritionSummary,
      analysis_confidence:
        averageConfidence >= 0.9 ? "high" : averageConfidence >= 0.7 ? "medium" : "low",
      uncertainty_notes: uncertaintyNotes,
      detected_meal_type: input.meal_type ?? detectMealType(input.meal_text),
    };
  },
};
