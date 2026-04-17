import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import type { SaveMealLogResult } from "@/lib/shared/types/tool-results";
import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function POST(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const body = await readJsonBody<{
      date?: string;
      meal_type?: "breakfast" | "lunch" | "dinner" | "snack";
      meal_text?: string;
      parsed_items?: SaveMealLogResult["meal_log"]["items"];
      analysis_result?: {
        calories: number;
        protein_g: number;
        fat_g: number;
        carbs_g: number;
        fiber_g?: number;
        sodium_mg?: number;
        analysis_confidence?: string;
      };
    }>(request);

    if (!body?.meal_text || !body?.date || !body?.meal_type || !body?.analysis_result) {
      return fail({
        code: "INVALID_INPUT",
        message: "date、meal_type、meal_text、analysis_result 为必填。",
      });
    }

    const registry = createDefaultToolRegistry();
    const result = await registry
      .get<Record<string, unknown>, SaveMealLogResult>("save_meal_log")
      .invoke(
        {
          user_id: currentUser.id,
          date: body.date,
          meal_type: body.meal_type,
          meal_text: body.meal_text,
          parsed_items:
            body.parsed_items?.map((item) => ({
              name:
                "food_name" in item && typeof item.food_name === "string"
                  ? item.food_name
                  : "name" in item && typeof item.name === "string"
                    ? item.name
                    : "未知食物",
              amount_text: item.amount_text,
              estimated_amount_value: item.estimated_amount_value,
              estimated_amount_unit: item.estimated_amount_unit,
              confidence: item.confidence,
              matched_source: item.matched_source,
              nutrition_summary: item.nutrition_summary,
            })) ?? [],
          nutrition_summary: body.analysis_result,
          analysis_confidence: body.analysis_result.analysis_confidence ?? null,
        },
        { user_id: currentUser.id },
      );

    return ok({
      meal_log_id: result.meal_log.id,
      daily_total: result.daily_total,
      meal_log: result.meal_log,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
