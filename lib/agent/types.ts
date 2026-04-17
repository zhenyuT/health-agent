export type AgentIntent =
  | "profile_update"
  | "food_qa"
  | "meal_analysis"
  | "meal_logging"
  | "daily_summary"
  | "weekly_review"
  | "meal_plan_generation"
  | "fallback_general";

export type AgentSessionState =
  | "received"
  | "awaiting_required_info"
  | "completed"
  | "failed"
  | "idle"
  | "active";

export interface ConversationTurn {
  role: "user" | "assistant" | "event";
  content: string;
  meta?: Record<string, unknown>;
  created_at: string;
}

export interface SessionUpdateInput {
  title?: string | null;
  intent?: AgentIntent | null;
  status?: AgentSessionState;
  user_message?: string;
  answer?: string;
}
