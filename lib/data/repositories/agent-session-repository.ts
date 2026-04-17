import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type {
  AgentSessionEntity,
  RuleEvaluationLogEntity,
  ToolCallLogEntity,
} from "@/lib/shared/types/repository";
import { parseJsonArray, parseJsonObject, stringifyJson } from "@/lib/shared/utils/json";

type RuleEvaluationRow = {
  id: string;
  user_id: string;
  session_id: string | null;
  task_type: string;
  target_type: string | null;
  target_id: string | null;
  input_snapshot_json: string;
  risk_flags_json: string;
  severity: string | null;
  warnings_json: string;
  adjustments_json: string;
  created_at: string;
};

type ToolCallRow = {
  id: string;
  user_id: string;
  session_id: string | null;
  tool_name: string;
  trace_id: string;
  request_json: string;
  response_json: string;
  success: number;
  error_code: string | null;
  latency_ms: number | null;
  created_at: string;
};

export class AgentSessionRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: {
    user_id: string;
    title?: string | null;
    session_status?: AgentSessionEntity["session_status"];
    current_intent?: string | null;
    current_state?: string | null;
    last_user_message?: string | null;
    last_agent_response?: string | null;
  }) {
    const timestamp = now();
    const entity: AgentSessionEntity = {
      id: createId("session"),
      user_id: input.user_id,
      title: input.title ?? null,
      session_status: input.session_status ?? "active",
      current_intent: input.current_intent ?? null,
      current_state: input.current_state ?? "idle",
      last_user_message: input.last_user_message ?? null,
      last_agent_response: input.last_agent_response ?? null,
      created_at: timestamp,
      updated_at: timestamp,
    };

    this.database
      .prepare(
        `
        INSERT INTO agent_sessions (
          id, user_id, title, session_status, current_intent, current_state,
          last_user_message, last_agent_response, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.user_id,
        entity.title,
        entity.session_status,
        entity.current_intent,
        entity.current_state,
        entity.last_user_message,
        entity.last_agent_response,
        entity.created_at,
        entity.updated_at,
      );

    return entity;
  }

  findById(sessionId: string) {
    const row = this.database
      .prepare("SELECT * FROM agent_sessions WHERE id = ?")
      .get(sessionId) as AgentSessionEntity | undefined;

    return row ?? null;
  }

  findByIdAndUserId(sessionId: string, userId: string) {
    const row = this.database
      .prepare("SELECT * FROM agent_sessions WHERE id = ? AND user_id = ?")
      .get(sessionId, userId) as AgentSessionEntity | undefined;

    return row ?? null;
  }

  findLatestByUserId(userId: string) {
    const row = this.database
      .prepare("SELECT * FROM agent_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1")
      .get(userId) as AgentSessionEntity | undefined;

    return row ?? null;
  }

  listByUserId(userId: string) {
    return this.database
      .prepare("SELECT * FROM agent_sessions WHERE user_id = ? ORDER BY updated_at DESC")
      .all(userId) as AgentSessionEntity[];
  }

  updateSession(
    sessionId: string,
    patch: Partial<Omit<AgentSessionEntity, "id" | "user_id" | "created_at">>,
  ) {
    const existing = this.findById(sessionId);
    if (!existing) {
      return null;
    }

    const entity: AgentSessionEntity = {
      ...existing,
      ...patch,
      updated_at: now(),
    };

    this.database
      .prepare(
        `
        UPDATE agent_sessions
        SET title = ?, session_status = ?, current_intent = ?, current_state = ?, last_user_message = ?,
            last_agent_response = ?, updated_at = ?
        WHERE id = ?
        `,
      )
      .run(
        entity.title,
        entity.session_status,
        entity.current_intent,
        entity.current_state,
        entity.last_user_message,
        entity.last_agent_response,
        entity.updated_at,
        sessionId,
      );

    return entity;
  }

  deleteById(sessionId: string) {
    this.database.prepare("DELETE FROM agent_sessions WHERE id = ?").run(sessionId);
  }

  createRuleLog(input: Omit<RuleEvaluationLogEntity, "id" | "created_at">) {
    const entity: RuleEvaluationLogEntity = {
      id: createId("rule_log"),
      created_at: now(),
      ...input,
    };

    this.database
      .prepare(
        `
        INSERT INTO rule_evaluation_logs (
          id, user_id, session_id, task_type, target_type, target_id, input_snapshot_json,
          risk_flags_json, severity, warnings_json, adjustments_json, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.user_id,
        entity.session_id,
        entity.task_type,
        entity.target_type,
        entity.target_id,
        stringifyJson(entity.input_snapshot),
        stringifyJson(entity.risk_flags),
        entity.severity,
        stringifyJson(entity.warnings),
        stringifyJson(entity.adjustments),
        entity.created_at,
      );

    return entity;
  }

  listRuleLogsBySession(sessionId: string) {
    const rows = this.database
      .prepare("SELECT * FROM rule_evaluation_logs WHERE session_id = ? ORDER BY created_at ASC")
      .all(sessionId) as RuleEvaluationRow[];

    return rows.map<RuleEvaluationLogEntity>((row) => ({
      id: row.id,
      user_id: row.user_id,
      session_id: row.session_id,
      task_type: row.task_type,
      target_type: row.target_type,
      target_id: row.target_id,
      input_snapshot: parseJsonObject(row.input_snapshot_json, {}),
      risk_flags: parseJsonArray(row.risk_flags_json),
      severity: row.severity,
      warnings: parseJsonArray(row.warnings_json),
      adjustments: parseJsonArray(row.adjustments_json),
      created_at: row.created_at,
    }));
  }

  createToolLog(input: Omit<ToolCallLogEntity, "id" | "created_at">) {
    const entity: ToolCallLogEntity = {
      id: createId("tool_log"),
      created_at: now(),
      ...input,
    };

    this.database
      .prepare(
        `
        INSERT INTO tool_call_logs (
          id, user_id, session_id, tool_name, trace_id, request_json, response_json,
          success, error_code, latency_ms, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.user_id,
        entity.session_id,
        entity.tool_name,
        entity.trace_id,
        stringifyJson(entity.request_payload),
        stringifyJson(entity.response_payload),
        entity.success ? 1 : 0,
        entity.error_code,
        entity.latency_ms,
        entity.created_at,
      );

    return entity;
  }

  listToolLogsBySession(sessionId: string) {
    const rows = this.database
      .prepare("SELECT * FROM tool_call_logs WHERE session_id = ? ORDER BY created_at ASC")
      .all(sessionId) as ToolCallRow[];

    return rows.map<ToolCallLogEntity>((row) => ({
      id: row.id,
      user_id: row.user_id,
      session_id: row.session_id,
      tool_name: row.tool_name,
      trace_id: row.trace_id,
      request_payload: parseJsonObject(row.request_json, {}),
      response_payload: parseJsonObject(row.response_json, {}),
      success: row.success === 1,
      error_code: row.error_code,
      latency_ms: row.latency_ms,
      created_at: row.created_at,
    }));
  }
}
