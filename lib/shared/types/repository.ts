import type { MealType, NutritionSummary, UserProfile } from "@/lib/shared/types/domain";

export type SessionStatus = "active" | "waiting_user" | "completed" | "abandoned";

export interface UserEntity {
  id: string;
  username: string | null;
  password_hash: string | null;
  password_updated_at: string | null;
  nickname: string | null;
  avatar_url: string | null;
  locale: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface HealthProfileEntity extends UserProfile {
  id: string;
  user_id: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ProfileVersionEntity {
  id: string;
  user_id: string;
  profile_version: number;
  profile_snapshot: UserProfile;
  source: string;
  created_at: string;
}

export interface MealLogItemInput {
  food_name: string;
  food_code?: string | null;
  amount_text: string;
  estimated_amount_value?: number | null;
  estimated_amount_unit?: string | null;
  cooking_method?: string | null;
  nutrition_summary?: Partial<NutritionSummary>;
  confidence?: number | null;
  matched_source?: string | null;
}

export interface MealLogEntity {
  id: string;
  user_id: string;
  log_date: string;
  meal_type: MealType;
  meal_text: string;
  source: string;
  analysis_confidence: string | null;
  nutrition_summary: NutritionSummary;
  confirmed_by_user: boolean;
  created_at: string;
  updated_at: string;
}

export interface MealLogWithItems extends MealLogEntity {
  items: MealLogItemEntity[];
}

export interface MealLogItemEntity {
  id: string;
  meal_log_id: string;
  food_name: string;
  food_code: string | null;
  amount_text: string;
  estimated_amount_value: number | null;
  estimated_amount_unit: string | null;
  cooking_method: string | null;
  nutrition_summary: Partial<NutritionSummary>;
  confidence: number | null;
  matched_source: string | null;
  created_at: string;
}

export interface DailySummaryEntity {
  id: string;
  user_id: string;
  summary_date: string;
  nutrition_summary: NutritionSummary;
  highlights: string[];
  issues: string[];
  next_actions: string[];
  summary_text: string;
  created_at: string;
}

export interface WeeklyReviewEntity {
  id: string;
  user_id: string;
  week_start_date: string;
  week_end_date: string;
  review_text: string;
  trend: Record<string, unknown>;
  issues: string[];
  next_actions: string[];
  created_at: string;
}

export interface MealPlanEntity {
  id: string;
  user_id: string;
  plan_type: "daily" | "weekly";
  start_date: string;
  end_date: string;
  goal: string | null;
  constraints: Record<string, unknown>;
  daily_calorie_target: number | null;
  daily_protein_target: number | null;
  plan_status: string;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface MealPlanDayEntity {
  id: string;
  meal_plan_id: string;
  plan_date: string;
  breakfast?: unknown;
  lunch?: unknown;
  dinner?: unknown;
  snack?: unknown;
  daily_estimated_calories?: number | null;
  daily_estimated_protein_g?: number | null;
  notes?: string | null;
  created_at: string;
}

export interface MealPlanWithDays extends MealPlanEntity {
  days: MealPlanDayEntity[];
}

export interface AgentSessionEntity {
  id: string;
  user_id: string;
  title: string | null;
  session_status: SessionStatus;
  current_intent: string | null;
  current_state: string | null;
  last_user_message: string | null;
  last_agent_response: string | null;
  created_at: string;
  updated_at: string;
}

export interface StrategyPreferenceEntity {
  id: string;
  user_id: string;
  prefers_short_answers: boolean;
  prefers_simple_meals: boolean;
  budget_sensitive: boolean;
  prefers_takeout_solutions: boolean;
  preferred_meal_style: string | null;
  dislikes_strict_control: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RuleEvaluationLogEntity {
  id: string;
  user_id: string;
  session_id: string | null;
  task_type: string;
  target_type: string | null;
  target_id: string | null;
  input_snapshot: Record<string, unknown>;
  risk_flags: string[];
  severity: string | null;
  warnings: string[];
  adjustments: string[];
  created_at: string;
}

export interface ToolCallLogEntity {
  id: string;
  user_id: string;
  session_id: string | null;
  tool_name: string;
  trace_id: string;
  request_payload: Record<string, unknown>;
  response_payload: Record<string, unknown>;
  success: boolean;
  error_code: string | null;
  latency_ms: number | null;
  created_at: string;
}

export interface AuthSessionEntity {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface AgentMessageEntity {
  id: string;
  session_id: string;
  user_id: string;
  role: "user" | "assistant" | "system" | "event";
  content: string;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface LongTermMemoryRecord<T = unknown> {
  key: string;
  session_id: string;
  value: T;
  updated_at: string;
  expires_at?: string | null;
}
