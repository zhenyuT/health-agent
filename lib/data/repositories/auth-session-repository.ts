import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type { AuthSessionEntity } from "@/lib/shared/types/repository";

type AuthSessionRow = AuthSessionEntity;

export class AuthSessionRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: {
    user_id: string;
    token_hash: string;
    expires_at: string;
  }) {
    const timestamp = now();
    const entity: AuthSessionEntity = {
      id: createId("auth_session"),
      user_id: input.user_id,
      token_hash: input.token_hash,
      expires_at: input.expires_at,
      created_at: timestamp,
      updated_at: timestamp,
    };

    this.database
      .prepare(
        `
        INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at, updated_at)
        VALUES (@id, @user_id, @token_hash, @expires_at, @created_at, @updated_at)
        `,
      )
      .run(entity);

    return entity;
  }

  findByTokenHash(tokenHash: string) {
    const row = this.database
      .prepare("SELECT * FROM auth_sessions WHERE token_hash = ?")
      .get(tokenHash) as AuthSessionRow | undefined;

    return row ?? null;
  }

  deleteById(id: string) {
    this.database.prepare("DELETE FROM auth_sessions WHERE id = ?").run(id);
  }

  deleteByTokenHash(tokenHash: string) {
    this.database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(tokenHash);
  }

  deleteExpiredSessions(referenceTime = now()) {
    this.database.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").run(referenceTime);
  }
}
