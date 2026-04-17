import { getDatabase } from "@/lib/data/db/client";
import { AuthSessionRepository } from "@/lib/data/repositories/auth-session-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { readJsonBody } from "@/lib/server/api";
import {
  createAuthToken,
  getAuthSessionExpiresAt,
  getSafeUser,
  hashAuthToken,
  normalizeUsername,
  setAuthCookie,
  verifyPasswordSync,
} from "@/lib/server/auth";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function POST(request: Request) {
  const body = await readJsonBody<{
    username?: string;
    password?: string;
  }>(request);

  const username = normalizeUsername(body?.username ?? "");
  const password = body?.password ?? "";

  if (!username || !password) {
    return fail({ code: "INVALID_CREDENTIALS", message: "账号和密码不能为空。" }, 400);
  }

  const database = getDatabase();
  const userRepository = new UserRepository(database);
  const user = userRepository.findByUsername(username);

  if (!user?.password_hash || !verifyPasswordSync(password, user.password_hash)) {
    return fail({ code: "INVALID_CREDENTIALS", message: "账号或密码错误。" }, 401);
  }

  const token = createAuthToken();
  new AuthSessionRepository(database).create({
    user_id: user.id,
    token_hash: hashAuthToken(token),
    expires_at: getAuthSessionExpiresAt(),
  });

  await setAuthCookie(token);

  return ok({ user: getSafeUser(user) });
}
