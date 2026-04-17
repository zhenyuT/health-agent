import { getDatabase } from "@/lib/data/db/client";
import { MealPlanRepository } from "@/lib/data/repositories/meal-plan-repository";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function GET(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { searchParams } = new URL(request.url);
    const planTypeParam = searchParams.get("plan_type");
    const date = searchParams.get("date");
    const planType = planTypeParam === "daily" || planTypeParam === "weekly" ? planTypeParam : undefined;
    const repository = new MealPlanRepository(getDatabase());

    const plan =
      planType && date
        ? repository.findByUserIdAndDate(currentUser.id, planType, date)
        : repository.findLatestByUserId(currentUser.id, planType);

    return ok({ plan });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const body = await readJsonBody<{
      plan_type?: "daily" | "weekly";
      date?: string;
      start_date?: string;
      profile?: Record<string, unknown>;
    }>(request);
    if (!body) {
      return fail({ code: "INVALID_BODY", message: "请求体不是有效 JSON。" });
    }

    const registry = createDefaultToolRegistry();
    const result =
      body.plan_type === "weekly"
        ? await registry.get("generate_weekly_plan").invoke(
            {
              user_id: currentUser.id,
              start_date: body.start_date ?? new Date().toISOString().slice(0, 10),
              profile: body.profile ?? null,
            },
            { user_id: currentUser.id },
          )
        : await registry.get("generate_daily_plan").invoke(
            {
              user_id: currentUser.id,
              date: body.date ?? new Date().toISOString().slice(0, 10),
              profile: body.profile ?? null,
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
