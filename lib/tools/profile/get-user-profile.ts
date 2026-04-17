import { getDatabase } from "@/lib/data/db/client";
import { ProfileRepository } from "@/lib/data/repositories/profile-repository";
import type { GetUserProfileResult } from "@/lib/shared/types/tool-results";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

function collectMissingFields(profile: GetUserProfileResult["profile"]) {
  if (!profile) {
    return ["age", "sex", "height_cm", "weight_kg", "goal", "activity_level"];
  }

  const required: Array<keyof NonNullable<GetUserProfileResult["profile"]>> = [
    "age",
    "sex",
    "height_cm",
    "weight_kg",
    "goal",
    "activity_level",
  ];

  return required.filter((field) => profile[field] === null);
}

export const getUserProfileTool: ToolDefinition<
  { user_id: string },
  GetUserProfileResult
> = {
  name: "get_user_profile",
  description: "获取用户健康档案及缺失字段。",
  async invoke(input) {
    const repository = new ProfileRepository(getDatabase());
    const profile = repository.findCurrentByUserId(input.user_id);

    return {
      user_id: input.user_id,
      profile,
      missing_fields: collectMissingFields(profile),
    };
  },
};
