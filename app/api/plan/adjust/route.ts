import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { fail, ok } from "@/lib/shared/utils/api-response";
import type { MealPlanWithDays } from "@/lib/shared/types/repository";
import type { MealPlanAdjustmentPatch } from "@/lib/shared/types/tool-results";

export async function POST(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const body = await readJsonBody<{
      source_plan?: MealPlanWithDays;
      adjustment_patch?: MealPlanAdjustmentPatch;
    }>(request);

    if (!body?.source_plan || !body.adjustment_patch || Object.keys(body.adjustment_patch).length === 0) {
      return fail({
        code: "INVALID_BODY",
        message: "source_plan 和 adjustment_patch 为必填，且 adjustment_patch 至少包含一个调整项。",
      });
    }

    const registry = createDefaultToolRegistry();
    const result = await registry.get("adjust_meal_plan").invoke(
      {
        user_id: currentUser.id,
        source_plan: body.source_plan,
        adjustment_patch: body.adjustment_patch,
      },
      { user_id: currentUser.id },
    );

    return ok(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
