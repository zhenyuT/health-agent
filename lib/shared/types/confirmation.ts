export type ConfirmationDomain =
  | "user_identity"
  | "health_profile"
  | "strategy_preferences";

export interface PendingConfirmation {
  id: string;
  kind: "profile_update";
  domain: ConfirmationDomain;
  title: string;
  message: string;
  patch: Record<string, unknown>;
  affected_fields: string[];
  status: "pending";
}
