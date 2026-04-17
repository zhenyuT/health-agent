import { getDatabase } from "@/lib/data/db/client";
import { SessionService } from "@/lib/agent/session/session-service";
import { AgentMessageRepository } from "@/lib/data/repositories/agent-message-repository";
import { ProfileRepository } from "@/lib/data/repositories/profile-repository";
import { StrategyPreferenceRepository } from "@/lib/data/repositories/strategy-preference-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";
import type { UserProfile } from "@/lib/shared/types/domain";
import { fail, ok } from "@/lib/shared/utils/api-response";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isPendingConfirmation(value: unknown): value is PendingConfirmation {
  return (
    isRecord(value) &&
    value.kind === "profile_update" &&
    (value.domain === "user_identity" ||
      value.domain === "health_profile" ||
      value.domain === "strategy_preferences") &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.message === "string" &&
    Array.isArray(value.affected_fields) &&
    value.affected_fields.every((item) => typeof item === "string") &&
    isRecord(value.patch) &&
    value.status === "pending"
  );
}

function normalizeUserIdentityPatch(patch: Record<string, unknown>) {
  if (typeof patch.nickname !== "string" || !patch.nickname.trim()) {
    return null;
  }

  return {
    nickname: patch.nickname.trim(),
  };
}

function normalizeHealthProfilePatch(patch: Record<string, unknown>) {
  const next: Partial<UserProfile> = {};

  if ("age" in patch) {
    if (typeof patch.age !== "number") return null;
    next.age = patch.age;
  }
  if ("sex" in patch) {
    if (patch.sex !== "female" && patch.sex !== "male" && patch.sex !== "other") return null;
    next.sex = patch.sex;
  }
  if ("height_cm" in patch) {
    if (typeof patch.height_cm !== "number") return null;
    next.height_cm = patch.height_cm;
  }
  if ("weight_kg" in patch) {
    if (typeof patch.weight_kg !== "number") return null;
    next.weight_kg = patch.weight_kg;
  }
  if ("goal" in patch) {
    if (
      patch.goal !== "fat_loss" &&
      patch.goal !== "muscle_gain" &&
      patch.goal !== "weight_maintenance"
    ) {
      return null;
    }
    next.goal = patch.goal;
  }
  if ("activity_level" in patch) {
    if (
      patch.activity_level !== "low" &&
      patch.activity_level !== "light" &&
      patch.activity_level !== "moderate" &&
      patch.activity_level !== "high"
    ) {
      return null;
    }
    next.activity_level = patch.activity_level;
  }
  if ("diet_preference" in patch) {
    if (
      patch.diet_preference !== "balanced" &&
      patch.diet_preference !== "high_protein" &&
      patch.diet_preference !== "low_carb" &&
      patch.diet_preference !== "vegetarian" &&
      patch.diet_preference !== "flexitarian"
    ) {
      return null;
    }
    next.diet_preference = patch.diet_preference;
  }
  if ("allergies" in patch) {
    if (!Array.isArray(patch.allergies) || !patch.allergies.every((item) => typeof item === "string")) {
      return null;
    }
    next.allergies = patch.allergies;
  }
  if ("avoid_foods" in patch) {
    if (!Array.isArray(patch.avoid_foods) || !patch.avoid_foods.every((item) => typeof item === "string")) {
      return null;
    }
    next.avoid_foods = patch.avoid_foods;
  }
  if ("health_tags" in patch) {
    if (!Array.isArray(patch.health_tags) || !patch.health_tags.every((item) => typeof item === "string")) {
      return null;
    }
    next.health_tags = patch.health_tags;
  }
  if ("daily_calorie_target" in patch) {
    if (typeof patch.daily_calorie_target !== "number") return null;
    next.daily_calorie_target = patch.daily_calorie_target;
  }
  if ("notes" in patch) {
    if (typeof patch.notes !== "string" && patch.notes !== null) return null;
    next.notes = patch.notes;
  }

  return Object.keys(next).length > 0 ? next : null;
}

function normalizeStrategyPreferencePatch(patch: Record<string, unknown>) {
  const next: Record<string, unknown> = {};

  for (const key of [
    "prefers_short_answers",
    "prefers_simple_meals",
    "budget_sensitive",
    "prefers_takeout_solutions",
    "dislikes_strict_control",
  ] as const) {
    if (key in patch) {
      if (typeof patch[key] !== "boolean") return null;
      next[key] = patch[key];
    }
  }

  if ("preferred_meal_style" in patch) {
    if (typeof patch.preferred_meal_style !== "string" && patch.preferred_meal_style !== null) {
      return null;
    }
    next.preferred_meal_style = patch.preferred_meal_style;
  }

  return Object.keys(next).length > 0 ? next : null;
}

async function createConfirmationEventMessage(input: {
  sessionId?: string;
  userId: string;
  confirmation: PendingConfirmation;
  value: Record<string, unknown>;
  messageRepository: AgentMessageRepository;
}) {
  if (!input.sessionId) {
    return;
  }

  input.messageRepository.create({
    session_id: input.sessionId,
    user_id: input.userId,
    role: "event",
    content: "已确认资料更新",
    meta: {
      event_type: "profile_update_confirmed",
      domain: input.confirmation.domain,
      affected_fields: input.confirmation.affected_fields,
      value: input.value,
    },
  });
}

export async function POST(request: Request) {
  const body = await readJsonBody<{
    session_id?: string;
    message_id?: string;
    action?: "confirm" | "reject";
    confirmation?: PendingConfirmation;
  }>(request);

  if (!body?.action || !body.confirmation) {
    return fail({ code: "INVALID_BODY", message: "action 和 confirmation 为必填。" });
  }

  if (!isPendingConfirmation(body.confirmation)) {
    return fail({ code: "INVALID_CONFIRMATION", message: "确认提案结构不合法。" });
  }

  try {
    const currentUser = await requireCurrentAuthUser();
    const database = getDatabase();
    const sessionService = new SessionService();
    const userRepository = new UserRepository(database);
    const profileRepository = new ProfileRepository(database);
    const strategyPreferenceRepository = new StrategyPreferenceRepository(database);
    const messageRepository = new AgentMessageRepository(database);

    if (body.session_id && !sessionService.getSessionForUser(currentUser.id, body.session_id)) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    if (body.message_id) {
      const message = messageRepository.findById(body.message_id);
      if (!message || message.user_id !== currentUser.id) {
        return fail({ code: "MESSAGE_NOT_FOUND", message: "消息不存在。" }, 404);
      }
      if (body.session_id && message.session_id !== body.session_id) {
        return fail({ code: "MESSAGE_SESSION_MISMATCH", message: "消息不属于当前会话。" }, 400);
      }

      const meta = isRecord(message.meta) ? { ...message.meta } : {};
      const existing = Array.isArray(meta.pending_confirmations) ? meta.pending_confirmations : [];
      meta.pending_confirmations = existing.filter(
        (item) => !isPendingConfirmation(item) || item.id !== body.confirmation?.id,
      );
      messageRepository.updateMeta(body.message_id, meta);
    }

    if (body.action === "reject") {
      return ok({ rejected: true, confirmation_id: body.confirmation.id });
    }

    if (body.confirmation.domain === "user_identity") {
      const patch = normalizeUserIdentityPatch(body.confirmation.patch);
      if (!patch) {
        return fail({ code: "INVALID_PATCH", message: "昵称更新内容不合法。" }, 400);
      }

      userRepository.upsert({ id: currentUser.id, nickname: patch.nickname });
      if (body.session_id) {
        await sessionService.writeLongTermMemory(body.session_id, "user_identity", patch);
      }
      await createConfirmationEventMessage({
        sessionId: body.session_id,
        userId: currentUser.id,
        confirmation: body.confirmation,
        value: patch,
        messageRepository,
      });

      return ok({
        confirmed: true,
        confirmation_id: body.confirmation.id,
        domain: body.confirmation.domain,
        value: patch,
      });
    }

    if (body.confirmation.domain === "health_profile") {
      const patch = normalizeHealthProfilePatch(body.confirmation.patch);
      if (!patch) {
        return fail({ code: "INVALID_PATCH", message: "健康档案更新内容不合法。" }, 400);
      }

      userRepository.upsert({ id: currentUser.id });
      const current = profileRepository.findCurrentByUserId(currentUser.id);
      const nextProfile: UserProfile = {
        age: current?.age ?? null,
        sex: current?.sex ?? null,
        height_cm: current?.height_cm ?? null,
        weight_kg: current?.weight_kg ?? null,
        goal: current?.goal ?? null,
        activity_level: current?.activity_level ?? null,
        diet_preference: current?.diet_preference ?? null,
        allergies: current?.allergies ?? [],
        avoid_foods: current?.avoid_foods ?? [],
        health_tags: current?.health_tags ?? [],
        daily_calorie_target: current?.daily_calorie_target ?? null,
        notes: current?.notes ?? null,
        ...patch,
      };
      const saved = profileRepository.saveCurrent(currentUser.id, nextProfile, "confirmation_api");
      await createConfirmationEventMessage({
        sessionId: body.session_id,
        userId: currentUser.id,
        confirmation: body.confirmation,
        value: patch,
        messageRepository,
      });

      return ok({
        confirmed: true,
        confirmation_id: body.confirmation.id,
        domain: body.confirmation.domain,
        updated_fields: Object.keys(patch),
        profile_version: saved.version,
      });
    }

    const patch = normalizeStrategyPreferencePatch(body.confirmation.patch);
    if (!patch) {
      return fail({ code: "INVALID_PATCH", message: "偏好更新内容不合法。" }, 400);
    }

    const saved = strategyPreferenceRepository.upsert(
      currentUser.id,
      patch,
      "confirmation_api",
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
        ...patch,
      });
    }
    await createConfirmationEventMessage({
      sessionId: body.session_id,
      userId: currentUser.id,
      confirmation: body.confirmation,
      value: patch,
      messageRepository,
    });

    return ok({
      confirmed: true,
      confirmation_id: body.confirmation.id,
      domain: body.confirmation.domain,
      value: saved,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
