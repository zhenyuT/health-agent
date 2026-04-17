import { randomUUID } from "node:crypto";

import type Database from "better-sqlite3";

export function now() {
  return new Date().toISOString();
}

export function createId(prefix: string) {
  return `${prefix}_${randomUUID()}`;
}

export function asBoolean(value: number | null | undefined) {
  return value === 1;
}

export function toSqliteBoolean(value: boolean) {
  return value ? 1 : 0;
}

export function runInTransaction<T>(database: Database.Database, operation: () => T) {
  const transaction = database.transaction(operation);
  return transaction();
}
