import { getDatabase } from "@/lib/data/db/client";
import { ProfileRepository } from "@/lib/data/repositories/profile-repository";
import { StrategyPreferenceRepository } from "@/lib/data/repositories/strategy-preference-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import type { ActivityLevel, BiologicalSex, DietPreference, UserGoal } from "@/lib/shared/types";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function GET(_request?: Request) {
  void _request;

  try {
    const user = await requireCurrentAuthUser();
    const database = getDatabase();
    const repository = new ProfileRepository(database);
    const strategyPreferenceRepository = new StrategyPreferenceRepository(database);

    return ok({
      ...(repository.findCurrentByUserId(user.id) ?? {}),
      strategy_preferences: strategyPreferenceRepository.findByUserId(user.id),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireCurrentAuthUser();
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) {
      return fail({ code: "INVALID_BODY", message: "请求体不是有效 JSON。" });
    }

    const database = getDatabase();
    new UserRepository(database).upsert({ id: user.id });
    const repository = new ProfileRepository(database);
    const strategyPreferenceRepository = new StrategyPreferenceRepository(database);
    const current = repository.findCurrentByUserId(user.id);
    const saved = repository.saveCurrent(user.id, {
      age: Number(body.age ?? current?.age ?? null) || null,
      sex: (body.sex as BiologicalSex | null) ?? current?.sex ?? null,
      height_cm: Number(body.height_cm ?? current?.height_cm ?? null) || null,
      weight_kg: Number(body.weight_kg ?? current?.weight_kg ?? null) || null,
      goal: (body.goal as UserGoal | null) ?? current?.goal ?? null,
      activity_level:
        (body.activity_level as ActivityLevel | null) ?? current?.activity_level ?? null,
      diet_preference:
        (body.diet_preference as DietPreference | null) ?? current?.diet_preference ?? null,
      allergies: (body.allergies as string[]) ?? current?.allergies ?? [],
      avoid_foods: (body.avoid_foods as string[]) ?? current?.avoid_foods ?? [],
      health_tags: (body.health_tags as string[]) ?? current?.health_tags ?? [],
      daily_calorie_target:
        Number(body.daily_calorie_target ?? current?.daily_calorie_target ?? null) || null,
      notes: (body.notes as string | null) ?? current?.notes ?? null,
    });

    const strategyPreferences = strategyPreferenceRepository.upsert(
      user.id,
      {
        prefers_short_answers:
          typeof body.prefers_short_answers === "boolean" ? body.prefers_short_answers : undefined,
        prefers_simple_meals:
          typeof body.prefers_simple_meals === "boolean" ? body.prefers_simple_meals : undefined,
        budget_sensitive:
          typeof body.budget_sensitive === "boolean" ? body.budget_sensitive : undefined,
        prefers_takeout_solutions:
          typeof body.prefers_takeout_solutions === "boolean"
            ? body.prefers_takeout_solutions
            : undefined,
        preferred_meal_style:
          typeof body.preferred_meal_style === "string" ? body.preferred_meal_style : undefined,
        dislikes_strict_control:
          typeof body.dislikes_strict_control === "boolean"
            ? body.dislikes_strict_control
            : undefined,
      },
      "profile_form",
    );

    return ok({
      profile_version: saved.version,
      profile: saved,
      strategy_preferences: strategyPreferences,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
