import { createDefaultToolRegistry } from "@/lib/tools/registry/default-registry";
import { unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const registry = createDefaultToolRegistry();
    const result = await registry.get("generate_daily_summary").invoke(
      { user_id: currentUser.id, date },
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
