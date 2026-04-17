import type Database from "better-sqlite3";

import { createId, now } from "@/lib/data/repositories/helpers";
import type { DailySummaryEntity } from "@/lib/shared/types/repository";
import { parseJsonArray } from "@/lib/shared/utils/json";

type DailySummaryRow = {
  id: string;
  user_id: string;
  summary_date: string;
  total_calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number | null;
  sodium_mg: number | null;
  highlights_json: string;
  issues_json: string;
  next_actions_json: string;
  summary_text: string;
  created_at: string;
};

function mapSummaryRow(row: DailySummaryRow): DailySummaryEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    summary_date: row.summary_date,
    nutrition_summary: {
      calories: row.total_calories,
      protein_g: row.protein_g,
      fat_g: row.fat_g,
      carbs_g: row.carbs_g,
      fiber_g: row.fiber_g ?? undefined,
      sodium_mg: row.sodium_mg ?? undefined,
    },
    highlights: parseJsonArray(row.highlights_json),
    issues: parseJsonArray(row.issues_json),
    next_actions: parseJsonArray(row.next_actions_json),
    summary_text: row.summary_text,
    created_at: row.created_at,
  };
}

export class DailySummaryRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: Omit<DailySummaryEntity, "id" | "created_at">) {
    const entity: DailySummaryEntity = {
      id: createId("summary"),
      created_at: now(),
      ...input,
    };

    this.database
      .prepare(
        `
        INSERT INTO daily_summaries (
          id, user_id, summary_date, total_calories, protein_g, fat_g, carbs_g, fiber_g, sodium_mg,
          highlights_json, issues_json, next_actions_json, summary_text, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        entity.id,
        entity.user_id,
        entity.summary_date,
        entity.nutrition_summary.calories,
        entity.nutrition_summary.protein_g,
        entity.nutrition_summary.fat_g,
        entity.nutrition_summary.carbs_g,
        entity.nutrition_summary.fiber_g ?? null,
        entity.nutrition_summary.sodium_mg ?? null,
        JSON.stringify(entity.highlights),
        JSON.stringify(entity.issues),
        JSON.stringify(entity.next_actions),
        entity.summary_text,
        entity.created_at,
      );

    return entity;
  }

  findByDate(userId: string, date: string) {
    const row = this.database
      .prepare(
        `
        SELECT *
        FROM daily_summaries
        WHERE user_id = ? AND summary_date = ?
        ORDER BY created_at DESC
        LIMIT 1
        `,
      )
      .get(userId, date) as DailySummaryRow | undefined;

    return row ? mapSummaryRow(row) : null;
  }
}
