import { getDatabase } from "@/lib/data/db/client";
import { AuthSessionRepository } from "@/lib/data/repositories/auth-session-repository";
import { clearAuthCookie, hashAuthToken, AUTH_COOKIE_NAME } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (token) {
    new AuthSessionRepository(getDatabase()).deleteByTokenHash(hashAuthToken(token));
  }

  await clearAuthCookie();

  return ok({ logged_out: true });
}
