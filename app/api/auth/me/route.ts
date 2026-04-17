import { getSafeUser, getCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET() {
  const user = await getCurrentAuthUser();
  return ok({ user: user ? getSafeUser(user) : null });
}
