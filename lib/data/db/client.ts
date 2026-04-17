import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import Database from "better-sqlite3";

import { initializeSchema } from "@/lib/data/db/schema/init";
import { prepareRuntimeStorageSync } from "@/lib/data/files/file-store";
import { SQLITE_DB_PATH } from "@/lib/shared/constants/runtime";

type DatabaseInstance = Database.Database;

const globalForDatabase = globalThis as typeof globalThis & {
  __healthAgentDatabase?: DatabaseInstance;
};

function createDatabase() {
  prepareRuntimeStorageSync();
  mkdirSync(dirname(SQLITE_DB_PATH), { recursive: true });

  const database = new Database(SQLITE_DB_PATH);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  initializeSchema(database);

  return database;
}

export function getDatabase() {
  if (!globalForDatabase.__healthAgentDatabase) {
    globalForDatabase.__healthAgentDatabase = createDatabase();
  }

  return globalForDatabase.__healthAgentDatabase;
}

export function pingDatabase() {
  const row = getDatabase().prepare("SELECT 1 as ok").get() as { ok: number };
  return row.ok === 1;
}
