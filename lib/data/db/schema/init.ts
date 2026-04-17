import type Database from "better-sqlite3";

import { SCHEMA_MIGRATIONS } from "@/lib/data/db/schema/migrations";
import { SQLITE_SCHEMA_STATEMENTS } from "@/lib/data/db/schema/schema";

export function initializeSchema(database: Database.Database) {
  const transaction = database.transaction(() => {
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);

    for (const sql of SQLITE_SCHEMA_STATEMENTS) {
      database.exec(sql);
    }

    const appliedMigrationIds = new Set(
      (
        database.prepare("SELECT id FROM schema_migrations").all() as Array<{ id: string }>
      ).map((row) => row.id),
    );

    for (const migration of SCHEMA_MIGRATIONS) {
      if (appliedMigrationIds.has(migration.id)) {
        continue;
      }

      migration.run(database);
      database
        .prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)")
        .run(migration.id, new Date().toISOString());
    }
  });

  transaction();
}
