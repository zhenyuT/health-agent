import type { RuleEvaluationResult } from "@/lib/shared/types/tool-results";

import type { RuleContext, RuleDefinition } from "@/lib/rules/engine/rule-types";
import { goalRules } from "@/lib/rules/packs/goal-rules";
import { healthTagRules } from "@/lib/rules/packs/health-tag-rules";
import { nutritionRules } from "@/lib/rules/packs/nutrition-rules";
import { safetyRules } from "@/lib/rules/packs/safety-rules";

function mergeResults(results: RuleEvaluationResult[]): RuleEvaluationResult {
  const severityWeight = { low: 1, medium: 2, high: 3 } as const;
  const severity = results.reduce<RuleEvaluationResult["severity"]>(
    (current, item) =>
      severityWeight[item.severity] > severityWeight[current] ? item.severity : current,
    "low",
  );

  return {
    risk_flags: Array.from(new Set(results.flatMap((item) => item.risk_flags))),
    severity,
    warnings: Array.from(new Set(results.flatMap((item) => item.warnings))),
    adjustments: Array.from(new Set(results.flatMap((item) => item.adjustments))),
    safe_to_continue: results.every((item) => item.safe_to_continue),
  };
}

function evaluateWithRules(context: RuleContext, rules: RuleDefinition[]) {
  const results = rules
    .map((rule) => rule.evaluate(context))
    .filter((result): result is RuleEvaluationResult => Boolean(result));

  return mergeResults(results);
}

export function evaluateMealRules(context: RuleContext) {
  return evaluateWithRules(context, [...safetyRules, ...goalRules, ...nutritionRules, ...healthTagRules]);
}
