import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { searchParams } = new URL(request.url);
    const weekStartDate = searchParams.get("week_start") ?? new Date().toISOString().slice(0, 10);
    const registry = createDefaultToolRegistry();
    const result = await registry
      .get<{ user_id: string; week_start_date: string }, { review: unknown }>(
        "generate_weekly_review",
      )
      .invoke(
        { user_id: currentUser.id, week_start_date: weekStartDate },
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
