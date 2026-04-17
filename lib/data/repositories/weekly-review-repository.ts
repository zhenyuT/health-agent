import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type { WeeklyReviewEntity } from "@/lib/shared/types/repository";
import { parseJsonArray, parseJsonObject, stringifyJson } from "@/lib/shared/utils/json";

type WeeklyReviewRow = {
  id: string;
  user_id: string;
  week_start_date: string;
  week_end_date: string;
  review_text: string;
  trend_json: string;
  issues_json: string;
  next_actions_json: string;
  created_at: string;
};

function mapWeeklyReviewRow(row: WeeklyReviewRow): WeeklyReviewEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    week_start_date: row.week_start_date,
    week_end_date: row.week_end_date,
    review_text: row.review_text,
    trend: parseJsonObject(row.trend_json, {}),
    issues: parseJsonArray(row.issues_json),
    next_actions: parseJsonArray(row.next_actions_json),
    created_at: row.created_at,
  };
}

export class WeeklyReviewRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: Omit<WeeklyReviewEntity, "id" | "created_at">) {
    const entity: WeeklyReviewEntity = {
      id: createId("weekly_review"),
      created_at: now(),
      ...input,
    };

    this.database
      .prepare(
        `
        INSERT INTO weekly_reviews (
          id, user_id, week_start_date, week_end_date, review_text,
          trend_json, issues_json, next_actions_json, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.user_id,
        entity.week_start_date,
        entity.week_end_date,
        entity.review_text,
        stringifyJson(entity.trend),
        stringifyJson(entity.issues),
        stringifyJson(entity.next_actions),
        entity.created_at,
      );

    return entity;
  }

  findLatest(userId: string, weekStartDate: string) {
    const row = this.database
      .prepare(
        `
        SELECT *
        FROM weekly_reviews
        WHERE user_id = ? AND week_start_date = ?
        ORDER BY created_at DESC
        LIMIT 1
        `,
      )
      .get(userId, weekStartDate) as WeeklyReviewRow | undefined;

    return row ? mapWeeklyReviewRow(row) : null;
  }
}
