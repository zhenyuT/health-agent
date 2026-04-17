import type { MealType, NutritionSummary, UserProfile } from "@/lib/shared/types/domain";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";
import type { DailySummaryEntity, MealLogEntity, MealLogItemEntity, MealPlanWithDays } from "@/lib/shared/types/repository";
import type { WeeklyReviewEntity } from "@/lib/shared/types/repository";

export interface AnalyzedMealItem {
  name: string;
  amount_text: string;
  estimated_amount_value?: number | null;
  estimated_amount_unit?: string | null;
  confidence: number;
  matched_source?: string | null;
  nutrition_summary?: Partial<NutritionSummary>;
  sugary_drink?: boolean;
  high_sodium?: boolean;
  high_purine?: boolean;
}

export interface AnalyzeMealResult {
  parsed_items: AnalyzedMealItem[];
  nutrition_summary: NutritionSummary;
  analysis_confidence: "low" | "medium" | "high";
  uncertainty_notes: string[];
  detected_meal_type: MealType | null;
}

export interface RuleEvaluationResult {
  risk_flags: string[];
  severity: "low" | "medium" | "high";
  warnings: string[];
  adjustments: string[];
  safe_to_continue: boolean;
}

export interface SaveMealLogResult {
  meal_log: MealLogEntity & { items: MealLogItemEntity[] };
  daily_total: NutritionSummary;
}

export interface GetMealLogsResult {
  logs: MealLogEntity[];
}

export interface DailySummaryResult {
  summary: DailySummaryEntity;
}

export interface WeeklyReviewResult {
  review: WeeklyReviewEntity;
}

export interface MealPlanResult {
  plan: MealPlanWithDays;
}

export interface MealPlanAdjustmentPatch {
  simplify?: boolean;
  reduce_calories?: boolean;
  increase_protein?: boolean;
  increase_vegetables?: boolean;
  takeout_friendly?: boolean;
  notes_for_regeneration?: string[];
}

export interface AdjustMealPlanResult {
  plan: MealPlanWithDays;
  applied_changes: string[];
  adjustment_patch: MealPlanAdjustmentPatch;
}

export interface NextAction {
  type: string;
  label: string;
  payload?: Record<string, unknown>;
}

export interface RecommendNextActionsResult {
  actions: NextAction[];
}

export interface GetUserProfileResult {
  user_id: string;
  profile: UserProfile | null;
  missing_fields: string[];
}

export interface UpdateUserProfileResult {
  success: true;
  updated_fields: string[];
  profile_version: number;
}

export interface ProposeProfileUpdateResult {
  confirmation: PendingConfirmation;
}
