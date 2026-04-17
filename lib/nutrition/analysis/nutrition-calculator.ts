import type { NutritionSummary } from "@/lib/shared/types/domain";

import type { ParsedMealItem } from "@/lib/nutrition/analysis/nutrition-types";

export function calculateNutritionSummary(items: ParsedMealItem[]): NutritionSummary {
  return items.reduce<NutritionSummary>(
    (total, item) => ({
      calories: total.calories + (item.nutrition_summary.calories ?? 0),
      protein_g: total.protein_g + (item.nutrition_summary.protein_g ?? 0),
      fat_g: total.fat_g + (item.nutrition_summary.fat_g ?? 0),
      carbs_g: total.carbs_g + (item.nutrition_summary.carbs_g ?? 0),
      fiber_g: (total.fiber_g ?? 0) + (item.nutrition_summary.fiber_g ?? 0),
      sodium_mg: (total.sodium_mg ?? 0) + (item.nutrition_summary.sodium_mg ?? 0),
    }),
    { calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0, fiber_g: 0, sodium_mg: 0 },
  );
}
