import type Database from "better-sqlite3";

import {
  asBoolean,
  createId,
  now,
  runInTransaction,
  toSqliteBoolean,
} from "@/lib/data/repositories/helpers";
import type {
  MealLogEntity,
  MealLogItemEntity,
  MealLogItemInput,
  MealLogWithItems,
} from "@/lib/shared/types/repository";

type MealLogRow = {
  id: string;
  user_id: string;
  log_date: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  meal_text: string;
  source: string;
  analysis_confidence: string | null;
  estimated_calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number | null;
  sodium_mg: number | null;
  confirmed_by_user: number;
  created_at: string;
  updated_at: string;
};

type MealLogItemRow = {
  id: string;
  meal_log_id: string;
  food_name: string;
  food_code: string | null;
  amount_text: string;
  estimated_amount_value: number | null;
  estimated_amount_unit: string | null;
  cooking_method: string | null;
  calories: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  confidence: number | null;
  matched_source: string | null;
  created_at: string;
};

function mapLogRow(row: MealLogRow): MealLogEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: row.log_date,
    meal_type: row.meal_type,
    meal_text: row.meal_text,
    source: row.source,
    analysis_confidence: row.analysis_confidence,
    nutrition_summary: {
      calories: row.estimated_calories,
      protein_g: row.protein_g,
      fat_g: row.fat_g,
      carbs_g: row.carbs_g,
      fiber_g: row.fiber_g ?? undefined,
      sodium_mg: row.sodium_mg ?? undefined,
    },
    confirmed_by_user: asBoolean(row.confirmed_by_user),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapItemRow(row: MealLogItemRow): MealLogItemEntity {
  return {
    id: row.id,
    meal_log_id: row.meal_log_id,
    food_name: row.food_name,
    food_code: row.food_code,
    amount_text: row.amount_text,
    estimated_amount_value: row.estimated_amount_value,
    estimated_amount_unit: row.estimated_amount_unit,
    cooking_method: row.cooking_method,
    nutrition_summary: {
      calories: row.calories ?? undefined,
      protein_g: row.protein_g ?? undefined,
      fat_g: row.fat_g ?? undefined,
      carbs_g: row.carbs_g ?? undefined,
      fiber_g: row.fiber_g ?? undefined,
      sodium_mg: row.sodium_mg ?? undefined,
    },
    confidence: row.confidence,
    matched_source: row.matched_source,
    created_at: row.created_at,
  };
}

export class MealLogRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: {
    user_id: string;
    log_date: string;
    meal_type: "breakfast" | "lunch" | "dinner" | "snack";
    meal_text: string;
    source?: string;
    analysis_confidence?: string | null;
    nutrition_summary: MealLogEntity["nutrition_summary"];
    confirmed_by_user?: boolean;
    items?: MealLogItemInput[];
  }) {
    return runInTransaction(this.database, () => {
      const timestamp = now();
      const mealLogId = createId("meal");

      this.database
        .prepare(
          `
          INSERT INTO meal_logs (
            id, user_id, log_date, meal_type, meal_text, source, analysis_confidence,
            estimated_calories, protein_g, fat_g, carbs_g, fiber_g, sodium_mg,
            confirmed_by_user, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          mealLogId,
          input.user_id,
          input.log_date,
          input.meal_type,
          input.meal_text,
          input.source ?? "manual",
          input.analysis_confidence ?? null,
          input.nutrition_summary.calories,
          input.nutrition_summary.protein_g,
          input.nutrition_summary.fat_g,
          input.nutrition_summary.carbs_g,
          input.nutrition_summary.fiber_g ?? null,
          input.nutrition_summary.sodium_mg ?? null,
          toSqliteBoolean(input.confirmed_by_user ?? false),
          timestamp,
          timestamp,
        );

      for (const item of input.items ?? []) {
        this.database
          .prepare(
            `
            INSERT INTO meal_log_items (
              id, meal_log_id, food_name, food_code, amount_text, estimated_amount_value,
              estimated_amount_unit, cooking_method, calories, protein_g, fat_g, carbs_g,
              fiber_g, sodium_mg, confidence, matched_source, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
          )
          .run(
            createId("meal_item"),
            mealLogId,
            item.food_name,
            item.food_code ?? null,
            item.amount_text,
            item.estimated_amount_value ?? null,
            item.estimated_amount_unit ?? null,
            item.cooking_method ?? null,
            item.nutrition_summary?.calories ?? null,
            item.nutrition_summary?.protein_g ?? null,
            item.nutrition_summary?.fat_g ?? null,
            item.nutrition_summary?.carbs_g ?? null,
            item.nutrition_summary?.fiber_g ?? null,
            item.nutrition_summary?.sodium_mg ?? null,
            item.confidence ?? null,
            item.matched_source ?? null,
            timestamp,
          );
      }

      return this.findById(mealLogId);
    });
  }

  findById(id: string) {
    const logRow = this.database
      .prepare("SELECT * FROM meal_logs WHERE id = ?")
      .get(id) as MealLogRow | undefined;

    if (!logRow) {
      return null;
    }

    const items = this.database
      .prepare("SELECT * FROM meal_log_items WHERE meal_log_id = ? ORDER BY created_at ASC")
      .all(id) as MealLogItemRow[];

    return {
      ...mapLogRow(logRow),
      items: items.map(mapItemRow),
    } satisfies MealLogWithItems;
  }

  listByDateRange(userId: string, dateFrom: string, dateTo: string) {
    const rows = this.database
      .prepare(
        `
        SELECT *
        FROM meal_logs
        WHERE user_id = ? AND log_date BETWEEN ? AND ?
        ORDER BY log_date DESC, created_at DESC
        `,
      )
      .all(userId, dateFrom, dateTo) as MealLogRow[];

    return rows.map(mapLogRow);
  }

  getDailyTotals(userId: string, date: string) {
    const row = this.database
      .prepare(
        `
        SELECT
          COALESCE(SUM(estimated_calories), 0) AS calories,
          COALESCE(SUM(protein_g), 0) AS protein_g,
          COALESCE(SUM(fat_g), 0) AS fat_g,
          COALESCE(SUM(carbs_g), 0) AS carbs_g,
          COALESCE(SUM(fiber_g), 0) AS fiber_g,
          COALESCE(SUM(sodium_mg), 0) AS sodium_mg
        FROM meal_logs
        WHERE user_id = ? AND log_date = ?
        `,
      )
      .get(userId, date) as {
      calories: number;
      protein_g: number;
      fat_g: number;
      carbs_g: number;
      fiber_g: number;
      sodium_mg: number;
    };

    return row;
  }
}
