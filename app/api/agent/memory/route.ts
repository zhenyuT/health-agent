import { getDatabase } from "@/lib/data/db/client";
import { StrategyPreferenceRepository } from "@/lib/data/repositories/strategy-preference-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { SessionService } from "@/lib/agent/session/session-service";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function GET(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const database = getDatabase();
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");
    const strategyPreferenceRepository = new StrategyPreferenceRepository(database);
    const userRepository = new UserRepository(database);
    const sessionService = new SessionService();

    const user = userRepository.findById(currentUser.id);
    const strategyPreferences = strategyPreferenceRepository.findByUserId(currentUser.id);
    if (sessionId && !sessionService.getSessionForUser(currentUser.id, sessionId)) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    return ok({
      user_id: currentUser.id,
      memory_snapshot: {
        user_identity: user?.nickname ? { nickname: user.nickname } : undefined,
        strategy_preferences: strategyPreferences
          ? {
              prefers_short_answers: strategyPreferences.prefers_short_answers,
              prefers_simple_meals: strategyPreferences.prefers_simple_meals,
              budget_sensitive: strategyPreferences.budget_sensitive,
              prefers_takeout_solutions: strategyPreferences.prefers_takeout_solutions,
              preferred_meal_style: strategyPreferences.preferred_meal_style,
              dislikes_strict_control: strategyPreferences.dislikes_strict_control,
            }
          : undefined,
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody<{
    session_id?: string;
    action?: "remove" | "confirm" | "reject";
    memory_key?: string;
    field?: string;
    value?: unknown;
  }>(request);

  if (!body?.action || !body.memory_key) {
    return fail({ code: "INVALID_BODY", message: "action 和 memory_key 为必填。" });
  }

  try {
    const currentUser = await requireCurrentAuthUser();
    const database = getDatabase();
    const sessionService = new SessionService();
    const strategyPreferenceRepository = new StrategyPreferenceRepository(database);
    const userRepository = new UserRepository(database);

    if (body.session_id && !sessionService.getSessionForUser(currentUser.id, body.session_id)) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    if (body.action === "reject") {
      return ok({ memory_key: body.memory_key, field: body.field ?? null, rejected: true });
    }

    if (body.action === "confirm") {
      if (body.memory_key === "user_identity" && body.value && typeof body.value === "object") {
        const nickname =
          typeof (body.value as { nickname?: unknown }).nickname === "string"
            ? (body.value as { nickname: string }).nickname
            : null;

        userRepository.upsert({ id: currentUser.id, nickname });
        if (body.session_id) {
          await sessionService.writeLongTermMemory(body.session_id, "user_identity", body.value);
        }

        return ok({ memory_key: "user_identity", confirmed: true, value: body.value });
      }

      if (
        body.memory_key === "strategy_preferences" &&
        body.value &&
        typeof body.value === "object" &&
        !Array.isArray(body.value)
      ) {
        const value = body.value as Record<string, unknown>;
        const saved = strategyPreferenceRepository.upsert(
          currentUser.id,
          {
            prefers_short_answers:
              typeof value.prefers_short_answers === "boolean"
                ? value.prefers_short_answers
                : undefined,
            prefers_simple_meals:
              typeof value.prefers_simple_meals === "boolean"
                ? value.prefers_simple_meals
                : undefined,
            budget_sensitive:
              typeof value.budget_sensitive === "boolean" ? value.budget_sensitive : undefined,
            prefers_takeout_solutions:
              typeof value.prefers_takeout_solutions === "boolean"
                ? value.prefers_takeout_solutions
                : undefined,
            preferred_meal_style:
              typeof value.preferred_meal_style === "string"
                ? value.preferred_meal_style
                : undefined,
            dislikes_strict_control:
              typeof value.dislikes_strict_control === "boolean"
                ? value.dislikes_strict_control
                : undefined,
          },
          "memory_confirmation",
        );

        if (body.session_id) {
          const memory = await sessionService.getLongTermMemory(body.session_id);
          const current =
            memory.strategy_preferences &&
            typeof memory.strategy_preferences === "object" &&
            !Array.isArray(memory.strategy_preferences)
              ? (memory.strategy_preferences as Record<string, unknown>)
              : {};

          await sessionService.writeLongTermMemory(body.session_id, "strategy_preferences", {
            ...current,
            ...value,
          });
        }

        return ok({ memory_key: "strategy_preferences", confirmed: true, value: saved });
      }

      return fail({ code: "INVALID_CONFIRMATION", message: "无法确认这条记忆。" }, 400);
    }

    if (body.memory_key === "user_identity" && body.field === "nickname") {
      userRepository.upsert({ id: currentUser.id, nickname: null });
      if (body.session_id) {
        await sessionService.deleteLongTermMemory(body.session_id, "user_identity");
      }

      return ok({ memory_key: "user_identity", field: "nickname", removed: true });
    }

    if (body.memory_key === "strategy_preferences" && body.field) {
      strategyPreferenceRepository.upsert(
        currentUser.id,
        body.field === "preferred_meal_style"
          ? { preferred_meal_style: null }
          : { [body.field]: false },
        "memory_panel",
      );

      if (body.session_id) {
        const memory = await sessionService.getLongTermMemory(body.session_id);
        const current =
          memory.strategy_preferences &&
          typeof memory.strategy_preferences === "object" &&
          !Array.isArray(memory.strategy_preferences)
            ? { ...(memory.strategy_preferences as Record<string, unknown>) }
            : {};

        if (body.field === "preferred_meal_style") {
          delete current.preferred_meal_style;
        } else {
          current[body.field] = false;
        }

        await sessionService.writeLongTermMemory(body.session_id, "strategy_preferences", current);
      }

      return ok({ memory_key: "strategy_preferences", field: body.field, removed: true });
    }

    return fail({ code: "UNSUPPORTED_MEMORY_OPERATION", message: "暂不支持这个记忆修正操作。" }, 400);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
