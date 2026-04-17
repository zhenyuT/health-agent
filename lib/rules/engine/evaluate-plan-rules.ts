import type { RuleContext } from "@/lib/rules/engine/rule-types";

import { evaluateMealRules } from "@/lib/rules/engine/evaluate-meal-rules";

export function evaluatePlanRules(context: RuleContext) {
  return evaluateMealRules({
    ...context,
    task_type: "meal_plan_generation",
  });
}
