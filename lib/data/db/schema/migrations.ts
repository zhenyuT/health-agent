import type Database from "better-sqlite3";

import { now } from "@/lib/data/repositories/helpers";
import { hashPasswordSync, normalizeUsername } from "@/lib/server/auth/password";

export type SchemaMigration = {
  id: string;
  run: (database: Database.Database) => void;
};

function hasColumn(database: Database.Database, tableName: string, columnName: string) {
  const rows = database
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name: string }>;

  return rows.some((row) => row.name === columnName);
}

function ensureColumn(database: Database.Database, tableName: string, sql: string, columnName: string) {
  if (hasColumn(database, tableName, columnName)) {
    return;
  }

  database.exec(`ALTER TABLE ${tableName} ADD COLUMN ${sql}`);
}

export const SCHEMA_MIGRATIONS: SchemaMigration[] = [
  {
    id: "20260412_auth_and_messages",
    run(database) {
      ensureColumn(database, "users", "username TEXT", "username");
      ensureColumn(database, "users", "password_hash TEXT", "password_hash");
      ensureColumn(database, "users", "password_updated_at TEXT", "password_updated_at");
      ensureColumn(database, "agent_sessions", "title TEXT", "title");

      database.exec(`
        CREATE TABLE IF NOT EXISTS auth_sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      database.exec(`
        CREATE TABLE IF NOT EXISTS agent_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          meta_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      database.exec(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);",
      );
      database.exec(
        "CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id, expires_at DESC);",
      );
      database.exec(
        "CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions(expires_at);",
      );
      database.exec(
        "CREATE INDEX IF NOT EXISTS idx_agent_messages_session_id ON agent_messages(session_id, created_at ASC);",
      );

      const legacyUserId = "mvp_demo_user";
      const username = normalizeUsername("tianzhenyu");
      const passwordHash = hashPasswordSync("123");
      const timestamp = now();

      database
        .prepare(
          `
          UPDATE users
          SET username = ?, password_hash = ?, password_updated_at = ?, updated_at = ?
          WHERE id = ?
          `,
        )
        .run(username, passwordHash, timestamp, timestamp, legacyUserId);

      database
        .prepare(
          `
          INSERT INTO users (
            id, username, password_hash, password_updated_at, nickname, avatar_url, locale, timezone, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            username = excluded.username,
            password_hash = excluded.password_hash,
            password_updated_at = excluded.password_updated_at,
            updated_at = excluded.updated_at
          `,
        )
        .run(
          legacyUserId,
          username,
          passwordHash,
          timestamp,
          "tianzhenyu",
          null,
          "zh-CN",
          "Asia/Shanghai",
          timestamp,
          timestamp,
        );
    },
  },
];
