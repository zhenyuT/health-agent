export type UserGoal = "fat_loss" | "muscle_gain" | "weight_maintenance";
export type ActivityLevel = "low" | "light" | "moderate" | "high";
export type DietPreference =
  | "balanced"
  | "high_protein"
  | "low_carb"
  | "vegetarian"
  | "flexitarian";
export type BiologicalSex = "female" | "male" | "other";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface UserProfile {
  age: number | null;
  sex: BiologicalSex | null;
  height_cm: number | null;
  weight_kg: number | null;
  goal: UserGoal | null;
  activity_level: ActivityLevel | null;
  diet_preference: DietPreference | null;
  allergies: string[];
  avoid_foods: string[];
  health_tags: string[];
  daily_calorie_target: number | null;
  notes?: string | null;
}

export interface UserRecord {
  id: string;
  nickname: string | null;
  locale: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface NutritionSummary {
  calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g?: number;
  sodium_mg?: number;
}
