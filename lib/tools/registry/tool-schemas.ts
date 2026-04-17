export const TOOL_INPUT_SCHEMAS: Record<string, Record<string, unknown>> = {
  get_user_profile: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  propose_profile_update: {
    type: "object",
    properties: {
      domain: {
        type: "string",
        enum: ["user_identity", "health_profile", "strategy_preferences"],
      },
      patch: {
        type: "object",
        description:
          "必须提供至少一个待确认字段。示例：昵称更新传 {\"nickname\":\"小宇\"}；健康档案更新传 {\"weight_kg\":72}。",
        properties: {
          nickname: { type: "string" },
          age: { type: "number" },
          sex: { type: "string", enum: ["female", "male", "other"] },
          height_cm: { type: "number" },
          weight_kg: { type: "number" },
          goal: { type: "string", enum: ["fat_loss", "muscle_gain", "weight_maintenance"] },
          activity_level: { type: "string", enum: ["low", "light", "moderate", "high"] },
          diet_preference: {
            type: "string",
            enum: ["balanced", "high_protein", "low_carb", "vegetarian", "flexitarian"],
          },
          allergies: { type: "array", items: { type: "string" } },
          avoid_foods: { type: "array", items: { type: "string" } },
          health_tags: { type: "array", items: { type: "string" } },
          daily_calorie_target: { type: "number" },
          notes: { type: "string" },
          prefers_short_answers: { type: "boolean" },
          prefers_simple_meals: { type: "boolean" },
          budget_sensitive: { type: "boolean" },
          prefers_takeout_solutions: { type: "boolean" },
          preferred_meal_style: { type: "string" },
          dislikes_strict_control: { type: "boolean" },
        },
        additionalProperties: false,
      },
      affected_fields: {
        type: "array",
        items: { type: "string" },
        minItems: 1,
      },
      title: { type: "string" },
      message: { type: "string" },
    },
    required: ["domain", "patch", "affected_fields"],
    additionalProperties: false,
  },
  update_user_profile: {
    type: "object",
    properties: {
      profile_patch: {
        type: "object",
        description: "只填写本轮用户明确提供或确认过的档案字段。",
        properties: {
          age: { type: "number" },
          sex: { type: "string", enum: ["female", "male", "other"] },
          height_cm: { type: "number" },
          weight_kg: { type: "number" },
          goal: { type: "string", enum: ["fat_loss", "muscle_gain", "weight_maintenance"] },
          activity_level: { type: "string", enum: ["low", "light", "moderate", "high"] },
          diet_preference: {
            type: "string",
            enum: ["balanced", "high_protein", "low_carb", "vegetarian", "flexitarian"],
          },
          allergies: { type: "array", items: { type: "string" } },
          avoid_foods: { type: "array", items: { type: "string" } },
          health_tags: { type: "array", items: { type: "string" } },
          daily_calorie_target: { type: "number" },
          notes: { type: "string" },
        },
        additionalProperties: false,
      },
    },
    required: ["profile_patch"],
    additionalProperties: false,
  },
  analyze_meal_text: {
    type: "object",
    properties: {
      meal_text: { type: "string" },
      meal_type: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"] },
    },
    required: ["meal_text"],
    additionalProperties: false,
  },
  save_meal_log: {
    type: "object",
    properties: {
      date: { type: "string", description: "YYYY-MM-DD" },
      meal_text: { type: "string" },
      meal_type: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"] },
    },
    required: ["date", "meal_text"],
    additionalProperties: false,
  },
  get_meal_logs: {
    type: "object",
    properties: {
      date_from: { type: "string", description: "YYYY-MM-DD" },
      date_to: { type: "string", description: "YYYY-MM-DD" },
    },
    required: ["date_from", "date_to"],
    additionalProperties: false,
  },
  generate_daily_summary: {
    type: "object",
    properties: {
      date: { type: "string", description: "YYYY-MM-DD" },
    },
    required: ["date"],
    additionalProperties: false,
  },
  generate_weekly_review: {
    type: "object",
    properties: {
      week_start_date: { type: "string", description: "YYYY-MM-DD" },
    },
    required: ["week_start_date"],
    additionalProperties: false,
  },
  generate_daily_plan: {
    type: "object",
    properties: {
      date: { type: "string", description: "YYYY-MM-DD" },
    },
    required: ["date"],
    additionalProperties: false,
  },
  generate_weekly_plan: {
    type: "object",
    properties: {
      start_date: { type: "string", description: "YYYY-MM-DD" },
    },
    required: ["start_date"],
    additionalProperties: false,
  },
  adjust_meal_plan: {
    type: "object",
    properties: {
      source_plan: {
        type: "object",
        description: "要调整的完整计划对象。",
      },
      adjustment_patch: {
        type: "object",
        properties: {
          simplify: { type: "boolean" },
          reduce_calories: { type: "boolean" },
          increase_protein: { type: "boolean" },
          increase_vegetables: { type: "boolean" },
          takeout_friendly: { type: "boolean" },
          notes_for_regeneration: {
            type: "array",
            items: { type: "string" },
          },
        },
        additionalProperties: false,
        minProperties: 1,
      },
    },
    required: ["source_plan", "adjustment_patch"],
    additionalProperties: false,
  },
};
