import { getDatabase } from "@/lib/data/db/client";
import { AuthSessionRepository } from "@/lib/data/repositories/auth-session-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { readJsonBody } from "@/lib/server/api";
import {
  createAuthToken,
  getAuthSessionExpiresAt,
  getSafeUser,
  hashAuthToken,
  hashPasswordSync,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  setAuthCookie,
} from "@/lib/server/auth";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function POST(request: Request) {
  const body = await readJsonBody<{
    username?: string;
    password?: string;
  }>(request);

  const rawUsername = body?.username?.trim() ?? "";
  const password = body?.password ?? "";

  if (!isValidUsername(rawUsername)) {
    return fail({ code: "INVALID_USERNAME", message: "账号需英文开头，可包含数字和下划线，长度 3-32。" });
  }

  if (!isValidPassword(password)) {
    return fail({ code: "INVALID_PASSWORD", message: "密码至少 6 位。" });
  }

  const username = normalizeUsername(rawUsername);
  const database = getDatabase();
  const userRepository = new UserRepository(database);

  if (userRepository.findByUsername(username)) {
    return fail({ code: "USERNAME_TAKEN", message: "账号已存在。" }, 409);
  }

  const user = userRepository.upsert({
    username,
    password_hash: hashPasswordSync(password),
    password_updated_at: new Date().toISOString(),
  });

  const token = createAuthToken();
  new AuthSessionRepository(database).create({
    user_id: user.id,
    token_hash: hashAuthToken(token),
    expires_at: getAuthSessionExpiresAt(),
  });

  await setAuthCookie(token);

  return ok({ user: getSafeUser(user) });
}
