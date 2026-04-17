import { adjustMealPlanTool } from "@/lib/tools/plan/adjust-meal-plan";
import { recommendNextActionsTool } from "@/lib/tools/actions/recommend-next-actions";
import { analyzeMealTextTool } from "@/lib/tools/meal/analyze-meal-text";
import { getMealLogsTool } from "@/lib/tools/meal/get-meal-logs";
import { saveMealLogTool } from "@/lib/tools/meal/save-meal-log";
import { generateDailyPlanTool } from "@/lib/tools/plan/generate-daily-plan";
import { generateWeeklyPlanTool } from "@/lib/tools/plan/generate-weekly-plan";
import { getUserProfileTool } from "@/lib/tools/profile/get-user-profile";
import { proposeProfileUpdateTool } from "@/lib/tools/profile/propose-profile-update";
import { updateUserProfileTool } from "@/lib/tools/profile/update-user-profile";
import { ToolRegistry } from "@/lib/tools/registry/tool-registry";
import { generateDailySummaryTool } from "@/lib/tools/summary/generate-daily-summary";
import { generateWeeklyReviewTool } from "@/lib/tools/summary/generate-weekly-review";

export function createDefaultToolRegistry() {
  const registry = new ToolRegistry();

  registry.register(getUserProfileTool);
  registry.register(proposeProfileUpdateTool);
  registry.register(updateUserProfileTool);
  registry.register(analyzeMealTextTool);
  registry.register(saveMealLogTool);
  registry.register(getMealLogsTool);
  registry.register(generateDailySummaryTool);
  registry.register(generateWeeklyReviewTool);
  registry.register(generateDailyPlanTool);
  registry.register(generateWeeklyPlanTool);
  registry.register(adjustMealPlanTool);
  registry.register(recommendNextActionsTool);

  return registry;
}
