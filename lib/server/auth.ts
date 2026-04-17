import { cookies } from "next/headers";

import { getDatabase } from "@/lib/data/db/client";
import { AuthSessionRepository } from "@/lib/data/repositories/auth-session-repository";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import type { UserEntity } from "@/lib/shared/types/repository";
import {
  createAuthToken,
  hashAuthToken,
  hashPasswordSync,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  verifyPasswordSync,
} from "@/lib/server/auth/password";

export const AUTH_COOKIE_NAME = "health_agent_session";
export const AUTH_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export class UnauthorizedError extends Error {
  constructor(message = "UNAUTHORIZED") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function getAuthSessionExpiresAt() {
  return new Date(Date.now() + AUTH_SESSION_MAX_AGE_SECONDS * 1000).toISOString();
}

export async function getCurrentAuthUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const database = getDatabase();
  const authSessionRepository = new AuthSessionRepository(database);
  const userRepository = new UserRepository(database);
  authSessionRepository.deleteExpiredSessions();

  const session = authSessionRepository.findByTokenHash(hashAuthToken(token));
  if (!session) {
    return null;
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    authSessionRepository.deleteById(session.id);
    return null;
  }

  return userRepository.findById(session.user_id);
}

export async function requireCurrentAuthUser() {
  const user = await getCurrentAuthUser();

  if (!user) {
    throw new UnauthorizedError();
  }

  return user;
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function getSafeUser(user: UserEntity) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    locale: user.locale,
    timezone: user.timezone,
  };
}

export {
  createAuthToken,
  hashAuthToken,
  hashPasswordSync,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  verifyPasswordSync,
};
