import type Database from "better-sqlite3";

import { createId, now, runInTransaction } from "@/lib/data/repositories/helpers";
import type {
  HealthProfileEntity,
  ProfileVersionEntity,
} from "@/lib/shared/types/repository";
import type { UserProfile } from "@/lib/shared/types/domain";
import { parseJsonArray, parseJsonObject, stringifyJson } from "@/lib/shared/utils/json";

type HealthProfileRow = {
  id: string;
  user_id: string;
  age: number | null;
  sex: "female" | "male" | "other" | null;
  height_cm: number | null;
  weight_kg: number | null;
  goal: "fat_loss" | "muscle_gain" | "weight_maintenance" | null;
  activity_level: "low" | "light" | "moderate" | "high" | null;
  diet_preference:
    | "balanced"
    | "high_protein"
    | "low_carb"
    | "vegetarian"
    | "flexitarian"
    | null;
  allergies_json: string;
  avoid_foods_json: string;
  health_tags_json: string;
  daily_calorie_target: number | null;
  notes: string | null;
  version: number;
  created_at: string;
  updated_at: string;
};

type ProfileVersionRow = {
  id: string;
  user_id: string;
  profile_version: number;
  profile_snapshot_json: string;
  source: string;
  created_at: string;
};

function mapProfileRow(row: HealthProfileRow): HealthProfileEntity {
  return {
    id: row.id,
    user_id: row.user_id,
    age: row.age,
    sex: row.sex,
    height_cm: row.height_cm,
    weight_kg: row.weight_kg,
    goal: row.goal,
    activity_level: row.activity_level,
    diet_preference: row.diet_preference,
    allergies: parseJsonArray(row.allergies_json),
    avoid_foods: parseJsonArray(row.avoid_foods_json),
    health_tags: parseJsonArray(row.health_tags_json),
    daily_calorie_target: row.daily_calorie_target,
    notes: row.notes,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toSnapshot(profile: HealthProfileEntity): UserProfile {
  return {
    age: profile.age,
    sex: profile.sex,
    height_cm: profile.height_cm,
    weight_kg: profile.weight_kg,
    goal: profile.goal,
    activity_level: profile.activity_level,
    diet_preference: profile.diet_preference,
    allergies: profile.allergies,
    avoid_foods: profile.avoid_foods,
    health_tags: profile.health_tags,
    daily_calorie_target: profile.daily_calorie_target,
    notes: profile.notes,
  };
}

const EMPTY_PROFILE: UserProfile = {
  age: null,
  sex: null,
  height_cm: null,
  weight_kg: null,
  goal: null,
  activity_level: null,
  diet_preference: null,
  allergies: [],
  avoid_foods: [],
  health_tags: [],
  daily_calorie_target: null,
  notes: null,
};

export class ProfileRepository {
  constructor(private readonly database: Database.Database) {}

  findCurrentByUserId(userId: string) {
    const row = this.database
      .prepare("SELECT * FROM health_profiles WHERE user_id = ?")
      .get(userId) as HealthProfileRow | undefined;

    return row ? mapProfileRow(row) : null;
  }

  saveCurrent(userId: string, profile: UserProfile, source = "system") {
    return runInTransaction(this.database, () => {
      const existing = this.findCurrentByUserId(userId);
      const timestamp = now();
      const entity: HealthProfileEntity = {
        id: existing?.id ?? createId("hp"),
        user_id: userId,
        version: (existing?.version ?? 0) + 1,
        created_at: existing?.created_at ?? timestamp,
        updated_at: timestamp,
        ...profile,
      };

      this.database
        .prepare(
          `
          INSERT INTO health_profiles (
            id, user_id, age, sex, height_cm, weight_kg, goal, activity_level, diet_preference,
            allergies_json, avoid_foods_json, health_tags_json, daily_calorie_target, notes, version,
            created_at, updated_at
          )
          VALUES (
            @id, @user_id, @age, @sex, @height_cm, @weight_kg, @goal, @activity_level, @diet_preference,
            @allergies_json, @avoid_foods_json, @health_tags_json, @daily_calorie_target, @notes, @version,
            @created_at, @updated_at
          )
          ON CONFLICT(user_id) DO UPDATE SET
            age = excluded.age,
            sex = excluded.sex,
            height_cm = excluded.height_cm,
            weight_kg = excluded.weight_kg,
            goal = excluded.goal,
            activity_level = excluded.activity_level,
            diet_preference = excluded.diet_preference,
            allergies_json = excluded.allergies_json,
            avoid_foods_json = excluded.avoid_foods_json,
            health_tags_json = excluded.health_tags_json,
            daily_calorie_target = excluded.daily_calorie_target,
            notes = excluded.notes,
            version = excluded.version,
            updated_at = excluded.updated_at
          `,
        )
        .run({
          ...entity,
          allergies_json: stringifyJson(entity.allergies),
          avoid_foods_json: stringifyJson(entity.avoid_foods),
          health_tags_json: stringifyJson(entity.health_tags),
        });

      this.database
        .prepare(
          `
          INSERT INTO profile_versions (id, user_id, profile_version, profile_snapshot_json, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          createId("hpv"),
          userId,
          entity.version,
          stringifyJson(toSnapshot(entity)),
          source,
          timestamp,
        );

      return entity;
    });
  }

  listVersions(userId: string) {
    const rows = this.database
      .prepare(
        `
        SELECT id, user_id, profile_version, profile_snapshot_json, source, created_at
        FROM profile_versions
        WHERE user_id = ?
        ORDER BY profile_version DESC
        `,
      )
      .all(userId) as ProfileVersionRow[];

    return rows.map<ProfileVersionEntity>((row) => ({
      id: row.id,
      user_id: row.user_id,
      profile_version: row.profile_version,
      profile_snapshot: parseJsonObject(row.profile_snapshot_json, EMPTY_PROFILE),
      source: row.source,
      created_at: row.created_at,
    }));
  }
}
