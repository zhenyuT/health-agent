import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

export function isValidUsername(username: string) {
  return /^[a-zA-Z][a-zA-Z0-9_]{2,31}$/.test(username);
}

export function isValidPassword(password: string) {
  return password.length >= 6;
}

export function hashPasswordSync(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derivedKey}`;
}

export function verifyPasswordSync(password: string, passwordHash: string) {
  const [algorithm, salt, expectedHash] = passwordHash.split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHash) {
    return false;
  }

  const actualHash = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (actualHash.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualHash, expectedBuffer);
}

export function createAuthToken() {
  return randomBytes(32).toString("hex");
}

export function hashAuthToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
