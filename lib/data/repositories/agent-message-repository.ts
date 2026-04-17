import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type { AgentMessageEntity } from "@/lib/shared/types/repository";
import { parseJsonObject, stringifyJson } from "@/lib/shared/utils/json";

type AgentMessageRow = {
  id: string;
  session_id: string;
  user_id: string;
  role: AgentMessageEntity["role"];
  content: string;
  meta_json: string;
  created_at: string;
};

export class AgentMessageRepository {
  constructor(private readonly database: Database.Database) {}

  findById(messageId: string) {
    const row = this.database
      .prepare("SELECT * FROM agent_messages WHERE id = ?")
      .get(messageId) as AgentMessageRow | undefined;

    return row
      ? {
          id: row.id,
          session_id: row.session_id,
          user_id: row.user_id,
          role: row.role,
          content: row.content,
          meta: parseJsonObject(row.meta_json, {}),
          created_at: row.created_at,
        }
      : null;
  }

  create(input: {
    session_id: string;
    user_id: string;
    role: AgentMessageEntity["role"];
    content: string;
    meta?: Record<string, unknown>;
  }) {
    const entity: AgentMessageEntity = {
      id: createId("agent_message"),
      session_id: input.session_id,
      user_id: input.user_id,
      role: input.role,
      content: input.content,
      meta: input.meta ?? {},
      created_at: now(),
    };

    this.database
      .prepare(
        `
        INSERT INTO agent_messages (id, session_id, user_id, role, content, meta_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.session_id,
        entity.user_id,
        entity.role,
        entity.content,
        stringifyJson(entity.meta),
        entity.created_at,
      );

    return entity;
  }

  updateMeta(messageId: string, meta: Record<string, unknown>) {
    this.database
      .prepare(
        `
        UPDATE agent_messages
        SET meta_json = ?
        WHERE id = ?
        `,
      )
      .run(stringifyJson(meta), messageId);
  }

  listBySessionId(sessionId: string) {
    const rows = this.database
      .prepare("SELECT * FROM agent_messages WHERE session_id = ? ORDER BY created_at ASC")
      .all(sessionId) as AgentMessageRow[];

    return rows.map<AgentMessageEntity>((row) => ({
      id: row.id,
      session_id: row.session_id,
      user_id: row.user_id,
      role: row.role,
      content: row.content,
      meta: parseJsonObject(row.meta_json, {}),
      created_at: row.created_at,
    }));
  }

  listRecentBySessionId(sessionId: string, limit: number) {
    const rows = this.database
      .prepare(
        `
        SELECT * FROM (
          SELECT * FROM agent_messages
          WHERE session_id = ?
          ORDER BY created_at DESC
          LIMIT ?
        )
        ORDER BY created_at ASC
        `,
      )
      .all(sessionId, limit) as AgentMessageRow[];

    return rows.map<AgentMessageEntity>((row) => ({
      id: row.id,
      session_id: row.session_id,
      user_id: row.user_id,
      role: row.role,
      content: row.content,
      meta: parseJsonObject(row.meta_json, {}),
      created_at: row.created_at,
    }));
  }
}
