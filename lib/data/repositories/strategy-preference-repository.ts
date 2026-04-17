import type Database from "better-sqlite3";

import { asBoolean, createId, now, toSqliteBoolean } from "@/lib/data/repositories/helpers";
import type { StrategyPreferenceEntity } from "@/lib/shared/types/repository";

type StrategyPreferenceRow = {
  id: string;
  user_id: string;
  prefers_short_answers: number;
  prefers_simple_meals: number;
  budget_sensitive: number;
  prefers_takeout_solutions: number;
  preferred_meal_style: string | null;
  dislikes_strict_control: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

function mapRow(row: StrategyPreferenceRow): StrategyPreferenceEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    prefers_short_answers: asBoolean(row.prefers_short_answers),
    prefers_simple_meals: asBoolean(row.prefers_simple_meals),
    budget_sensitive: asBoolean(row.budget_sensitive),
    prefers_takeout_solutions: asBoolean(row.prefers_takeout_solutions),
    preferred_meal_style: row.preferred_meal_style,
    dislikes_strict_control: asBoolean(row.dislikes_strict_control),
    updated_by: row.updated_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class StrategyPreferenceRepository {
  constructor(private readonly database: Database.Database) {}

  findByUserId(userId: string) {
    const row = this.database
      .prepare("SELECT * FROM strategy_preferences WHERE user_id = ?")
      .get(userId) as StrategyPreferenceRow | undefined;

    return row ? mapRow(row) : null;
  }

  upsert(
    userId: string,
    patch: Partial<
      Pick<
        StrategyPreferenceEntity,
        | "prefers_short_answers"
        | "prefers_simple_meals"
        | "budget_sensitive"
        | "prefers_takeout_solutions"
        | "preferred_meal_style"
        | "dislikes_strict_control"
      >
    >,
    updatedBy = "agent",
  ) {
    const existing = this.findByUserId(userId);
    const timestamp = now();
    const entity: StrategyPreferenceEntity = {
      id: existing?.id ?? createId("sp"),
      user_id: userId,
      prefers_short_answers: patch.prefers_short_answers ?? existing?.prefers_short_answers ?? false,
      prefers_simple_meals: patch.prefers_simple_meals ?? existing?.prefers_simple_meals ?? false,
      budget_sensitive: patch.budget_sensitive ?? existing?.budget_sensitive ?? false,
      prefers_takeout_solutions:
        patch.prefers_takeout_solutions ?? existing?.prefers_takeout_solutions ?? false,
      preferred_meal_style:
        patch.preferred_meal_style ?? existing?.preferred_meal_style ?? null,
      dislikes_strict_control:
        patch.dislikes_strict_control ?? existing?.dislikes_strict_control ?? false,
      updated_by: updatedBy ?? existing?.updated_by ?? null,
      created_at: existing?.created_at ?? timestamp,
      updated_at: timestamp,
    };

    this.database
      .prepare(
        `
        INSERT INTO strategy_preferences (
          id, user_id, prefers_short_answers, prefers_simple_meals, budget_sensitive,
          prefers_takeout_solutions, preferred_meal_style, dislikes_strict_control,
          updated_by, created_at, updated_at
        )
        VALUES (
          @id, @user_id, @prefers_short_answers, @prefers_simple_meals, @budget_sensitive,
          @prefers_takeout_solutions, @preferred_meal_style, @dislikes_strict_control,
          @updated_by, @created_at, @updated_at
        )
        ON CONFLICT(user_id) DO UPDATE SET
          prefers_short_answers = excluded.prefers_short_answers,
          prefers_simple_meals = excluded.prefers_simple_meals,
          budget_sensitive = excluded.budget_sensitive,
          prefers_takeout_solutions = excluded.prefers_takeout_solutions,
          preferred_meal_style = excluded.preferred_meal_style,
          dislikes_strict_control = excluded.dislikes_strict_control,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at
        `,
      )
      .run({
        ...entity,
        prefers_short_answers: toSqliteBoolean(entity.prefers_short_answers),
        prefers_simple_meals: toSqliteBoolean(entity.prefers_simple_meals),
        budget_sensitive: toSqliteBoolean(entity.budget_sensitive),
        prefers_takeout_solutions: toSqliteBoolean(entity.prefers_takeout_solutions),
        dislikes_strict_control: toSqliteBoolean(entity.dislikes_strict_control),
      });

    return entity;
  }
}
