import type Database from "better-sqlite3";

import { createId, now, runInTransaction } from "@/lib/data/repositories/helpers";
import type { MealPlanDayEntity, MealPlanEntity, MealPlanWithDays } from "@/lib/shared/types/repository";
import { parseJsonObject, stringifyJson } from "@/lib/shared/utils/json";

type MealPlanRow = {
  id: string;
  user_id: string;
  plan_type: "daily" | "weekly";
  start_date: string;
  end_date: string;
  goal: string | null;
  constraints_json: string;
  daily_calorie_target: number | null;
  daily_protein_target: number | null;
  plan_status: string;
  source: string;
  created_at: string;
  updated_at: string;
};

type MealPlanDayRow = {
  id: string;
  meal_plan_id: string;
  plan_date: string;
  breakfast_json: string | null;
  lunch_json: string | null;
  dinner_json: string | null;
  snack_json: string | null;
  daily_estimated_calories: number | null;
  daily_estimated_protein_g: number | null;
  notes: string | null;
  created_at: string;
};

function mapPlanRow(row: MealPlanRow): MealPlanEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    plan_type: row.plan_type,
    start_date: row.start_date,
    end_date: row.end_date,
    goal: row.goal,
    constraints: parseJsonObject(row.constraints_json, {}),
    daily_calorie_target: row.daily_calorie_target,
    daily_protein_target: row.daily_protein_target,
    plan_status: row.plan_status,
    source: row.source,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapPlanDayRow(row: MealPlanDayRow): MealPlanDayEntity {
  return {
    id: row.id,
    meal_plan_id: row.meal_plan_id,
    plan_date: row.plan_date,
    breakfast: parseJsonObject(row.breakfast_json, null),
    lunch: parseJsonObject(row.lunch_json, null),
    dinner: parseJsonObject(row.dinner_json, null),
    snack: parseJsonObject(row.snack_json, null),
    daily_estimated_calories: row.daily_estimated_calories,
    daily_estimated_protein_g: row.daily_estimated_protein_g,
    notes: row.notes,
    created_at: row.created_at,
  };
}

export class MealPlanRepository {
  constructor(private readonly database: Database.Database) {}

  create(input: {
    user_id: string;
    plan_type: "daily" | "weekly";
    start_date: string;
    end_date: string;
    goal?: string | null;
    constraints?: Record<string, unknown>;
    daily_calorie_target?: number | null;
    daily_protein_target?: number | null;
    plan_status?: string;
    source?: string;
    days?: Array<Omit<MealPlanDayEntity, "id" | "meal_plan_id" | "created_at">>;
  }) {
    return runInTransaction(this.database, () => {
      const timestamp = now();
      const planId = createId("plan");

      this.database
        .prepare(
          `
          INSERT INTO meal_plans (
            id, user_id, plan_type, start_date, end_date, goal, constraints_json,
            daily_calorie_target, daily_protein_target, plan_status, source, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          planId,
          input.user_id,
          input.plan_type,
          input.start_date,
          input.end_date,
          input.goal ?? null,
          stringifyJson(input.constraints ?? {}),
          input.daily_calorie_target ?? null,
          input.daily_protein_target ?? null,
          input.plan_status ?? "draft",
          input.source ?? "system",
          timestamp,
          timestamp,
        );

      for (const day of input.days ?? []) {
        this.database
          .prepare(
            `
            INSERT INTO meal_plan_days (
              id, meal_plan_id, plan_date, breakfast_json, lunch_json, dinner_json, snack_json,
              daily_estimated_calories, daily_estimated_protein_g, notes, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
          )
          .run(
            createId("plan_day"),
            planId,
            day.plan_date,
            stringifyJson(day.breakfast ?? null),
            stringifyJson(day.lunch ?? null),
            stringifyJson(day.dinner ?? null),
            stringifyJson(day.snack ?? null),
            day.daily_estimated_calories ?? null,
            day.daily_estimated_protein_g ?? null,
            day.notes ?? null,
            timestamp,
          );
      }

      return this.findById(planId);
    });
  }

  findById(planId: string) {
    const row = this.database
      .prepare("SELECT * FROM meal_plans WHERE id = ?")
      .get(planId) as MealPlanRow | undefined;

    if (!row) {
      return null;
    }

    const days = this.database
      .prepare("SELECT * FROM meal_plan_days WHERE meal_plan_id = ? ORDER BY plan_date ASC")
      .all(planId) as MealPlanDayRow[];

    return {
      ...mapPlanRow(row),
      days: days.map(mapPlanDayRow),
    } satisfies MealPlanWithDays;
  }

  findLatestByUserId(userId: string, planType?: "daily" | "weekly") {
    const row = (
      planType
        ? this.database
            .prepare(
              `
              SELECT * FROM meal_plans
              WHERE user_id = ? AND plan_type = ?
              ORDER BY start_date DESC, created_at DESC
              LIMIT 1
              `,
            )
            .get(userId, planType)
        : this.database
            .prepare(
              `
              SELECT * FROM meal_plans
              WHERE user_id = ?
              ORDER BY start_date DESC, created_at DESC
              LIMIT 1
              `,
            )
            .get(userId)
    ) as MealPlanRow | undefined;

    if (!row) {
      return null;
    }

    return this.findById(row.id);
  }

  findByUserIdAndDate(userId: string, planType: "daily" | "weekly", date: string) {
    const row = (
      planType === "weekly"
        ? this.database
            .prepare(
              `
              SELECT * FROM meal_plans
              WHERE user_id = ? AND plan_type = 'weekly' AND start_date = ?
              ORDER BY created_at DESC
              LIMIT 1
              `,
            )
            .get(userId, date)
        : this.database
            .prepare(
              `
              SELECT * FROM meal_plans
              WHERE user_id = ? AND plan_type = 'daily' AND start_date = ?
              ORDER BY created_at DESC
              LIMIT 1
              `,
            )
            .get(userId, date)
    ) as MealPlanRow | undefined;

    if (!row) {
      return null;
    }

    return this.findById(row.id);
  }
}
