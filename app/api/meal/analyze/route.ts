import { evaluateMealRules } from "@/lib/rules/engine/evaluate-meal-rules";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import type { AnalyzeMealResult } from "@/lib/shared/types/tool-results";
import type { UserGoal } from "@/lib/shared/types";
import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function POST(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const body = await readJsonBody<{
      meal_text?: string;
      meal_type?: "breakfast" | "lunch" | "dinner" | "snack";
      goal?: string | null;
      health_tags?: string[];
    }>(request);

    if (!body?.meal_text) {
      return fail({ code: "MISSING_MEAL_TEXT", message: "meal_text 为必填。" });
    }

    const registry = createDefaultToolRegistry();
    const result = await registry
      .get<
        {
          user_id: string;
          meal_text: string;
          meal_type?: "breakfast" | "lunch" | "dinner" | "snack";
          context?: { goal?: string | null; health_tags?: string[] };
        },
        AnalyzeMealResult
      >("analyze_meal_text")
      .invoke(
        {
          user_id: currentUser.id,
          meal_text: body.meal_text,
          meal_type: body.meal_type,
          context: {
            goal: body.goal ?? null,
            health_tags: body.health_tags ?? [],
          },
        },
        { user_id: currentUser.id },
      );

    const rules = evaluateMealRules({
      task_type: "meal_analysis",
      meal_type: body.meal_type ?? result.detected_meal_type,
      profile: {
        goal: (body.goal as UserGoal | null) ?? null,
        health_tags: body.health_tags ?? [],
      },
      nutrition_summary: result.nutrition_summary,
      parsed_items: result.parsed_items,
    });

    return ok({
      ...result,
      risk_flags: rules.risk_flags,
      suggestions: rules.adjustments,
      warnings: rules.warnings,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
