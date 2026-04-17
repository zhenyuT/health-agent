import { getDatabase } from "@/lib/data/db/client";
import { ProfileRepository } from "@/lib/data/repositories/profile-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import type { UpdateUserProfileResult } from "@/lib/shared/types/tool-results";
import type { UserProfile } from "@/lib/shared/types/domain";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

export const updateUserProfileTool: ToolDefinition<
  { user_id: string; profile_patch: Partial<UserProfile> },
  UpdateUserProfileResult
> = {
  name: "update_user_profile",
  description: "更新用户健康档案并生成版本记录。",
  async invoke(input) {
    const database = getDatabase();
    const userRepository = new UserRepository(database);
    const profileRepository = new ProfileRepository(database);

    userRepository.upsert({ id: input.user_id });
    const current = profileRepository.findCurrentByUserId(input.user_id);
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
      ...input.profile_patch,
    };

    const saved = profileRepository.saveCurrent(input.user_id, nextProfile, "tool_update");

    return {
      success: true,
      updated_fields: Object.keys(input.profile_patch),
      profile_version: saved.version,
    };
  },
};
