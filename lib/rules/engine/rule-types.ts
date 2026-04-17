import type { MealType, NutritionSummary, UserProfile } from "@/lib/shared/types/domain";
import type { RuleEvaluationResult } from "@/lib/shared/types/tool-results";

export interface RuleContext {
  task_type: "meal_analysis" | "meal_plan_generation" | "daily_summary";
  meal_type?: MealType | null;
  profile: Partial<UserProfile> | null;
  nutrition_summary: NutritionSummary;
  parsed_items?: Array<{
    name: string;
    sugary_drink?: boolean;
    high_sodium?: boolean;
    high_purine?: boolean;
  }>;
  extra?: Record<string, unknown>;
}

export interface RuleDefinition {
  id: string;
  evaluate: (context: RuleContext) => RuleEvaluationResult | null;
}
