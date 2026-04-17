import { MOCK_FOOD_CATALOG } from "@/lib/nutrition/food-catalog/mock-food-catalog";

export function matchFoodEntry(rawText: string) {
  const normalized = rawText.trim();
  const entry = MOCK_FOOD_CATALOG.find((item) =>
    item.aliases.some((alias) => normalized.includes(alias)),
  );

  return entry ?? null;
}
