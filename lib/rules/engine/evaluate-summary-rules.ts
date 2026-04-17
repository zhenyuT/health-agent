import type { RuleContext } from "@/lib/rules/engine/rule-types";

import { evaluateMealRules } from "@/lib/rules/engine/evaluate-meal-rules";

export function evaluateSummaryRules(context: RuleContext) {
  return evaluateMealRules({
    ...context,
    task_type: "daily_summary",
  });
}
