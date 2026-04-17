import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { searchParams } = new URL(request.url);
    const dateFrom = searchParams.get("date_from") ?? new Date().toISOString().slice(0, 10);
    const dateTo = searchParams.get("date_to") ?? dateFrom;
    const registry = createDefaultToolRegistry();
    const result = await registry.get("get_meal_logs").invoke(
      { user_id: currentUser.id, date_from: dateFrom, date_to: dateTo },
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
