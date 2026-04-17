import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type { UserEntity } from "@/lib/shared/types/repository";

type UserRow = UserEntity;

export class UserRepository {
  constructor(private readonly database: Database.Database) {}

  findById(userId: string) {
    const row = this.database
      .prepare(
        `
        SELECT id, username, password_hash, password_updated_at, nickname, avatar_url, locale, timezone, created_at, updated_at
        FROM users
        WHERE id = ?
        `,
      )
      .get(userId) as UserRow | undefined;

    return row ?? null;
  }

  findByUsername(username: string) {
    const row = this.database
      .prepare(
        `
        SELECT id, username, password_hash, password_updated_at, nickname, avatar_url, locale, timezone, created_at, updated_at
        FROM users
        WHERE username = ?
        `,
      )
      .get(username) as UserRow | undefined;

    return row ?? null;
  }

  upsert(input: {
    id?: string;
    username?: string | null;
    password_hash?: string | null;
    password_updated_at?: string | null;
    nickname?: string | null;
    avatar_url?: string | null;
    locale?: string;
    timezone?: string;
  }) {
    const existing = input.id ? this.findById(input.id) : null;
    const timestamp = now();
    const entity: UserEntity = {
      id: existing?.id ?? input.id ?? createId("user"),
      username: input.username ?? existing?.username ?? null,
      password_hash: input.password_hash ?? existing?.password_hash ?? null,
      password_updated_at: input.password_updated_at ?? existing?.password_updated_at ?? null,
      nickname: input.nickname ?? existing?.nickname ?? null,
      avatar_url: input.avatar_url ?? existing?.avatar_url ?? null,
      locale: input.locale ?? existing?.locale ?? "zh-CN",
      timezone: input.timezone ?? existing?.timezone ?? "Asia/Shanghai",
      created_at: existing?.created_at ?? timestamp,
      updated_at: timestamp,
    };

    this.database
      .prepare(
        `
        INSERT INTO users (
          id, username, password_hash, password_updated_at, nickname, avatar_url, locale, timezone, created_at, updated_at
        )
        VALUES (
          @id, @username, @password_hash, @password_updated_at, @nickname, @avatar_url, @locale, @timezone, @created_at, @updated_at
        )
        ON CONFLICT(id) DO UPDATE SET
          username = excluded.username,
          password_hash = excluded.password_hash,
          password_updated_at = excluded.password_updated_at,
          nickname = excluded.nickname,
          avatar_url = excluded.avatar_url,
          locale = excluded.locale,
          timezone = excluded.timezone,
          updated_at = excluded.updated_at
        `,
      )
      .run(entity);

    return entity;
  }
}
