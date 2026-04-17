import type { MealType, NutritionSummary } from "@/lib/shared/types/domain";

export interface FoodCatalogEntry {
  name: string;
  aliases: string[];
  default_amount_text: string;
  amount_value: number;
  amount_unit: string;
  category: "protein" | "carb" | "vegetable" | "drink" | "fruit" | "mixed";
  sugary_drink?: boolean;
  high_sodium?: boolean;
  high_purine?: boolean;
  nutrition_summary: NutritionSummary;
}

export interface ParsedMealItem {
  name: string;
  amount_text: string;
  estimated_amount_value: number | null;
  estimated_amount_unit: string | null;
  confidence: number;
  matched_source: string;
  nutrition_summary: Partial<NutritionSummary>;
  category: FoodCatalogEntry["category"];
  sugary_drink?: boolean;
  high_sodium?: boolean;
  high_purine?: boolean;
}

export interface MealAnalysisContext {
  meal_type?: MealType | null;
  profile_goal?: string | null;
  health_tags?: string[];
}
