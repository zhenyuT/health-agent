import { getDatabase } from "@/lib/data/db/client";
import { MealPlanRepository } from "@/lib/data/repositories/meal-plan-repository";
import type { AdjustMealPlanResult, MealPlanAdjustmentPatch } from "@/lib/shared/types/tool-results";
import type { MealPlanWithDays } from "@/lib/shared/types/repository";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

type AdjustableDay = {
  plan_date: string;
  breakfast: unknown;
  lunch: unknown;
  dinner: unknown;
  snack: unknown;
  daily_estimated_calories: number | null | undefined;
  daily_estimated_protein_g: number | null | undefined;
  notes: string | null | undefined;
};

function asMealItems(value: unknown) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : [];
}

function replaceItems(
  items: unknown,
  replacements: Array<{ from: RegExp; to: string }>,
  fallback?: Array<{ name: string }>,
) {
  const source = asMealItems(items).map((item) => ({ ...(item as Record<string, unknown>) }));
  const next = source.map((item) => {
    const currentName = typeof item.name === "string" ? item.name : "";
    const matched = replacements.find((replacement) => replacement.from.test(currentName));
    return matched ? { ...item, name: matched.to } : item;
  });

  if (next.length === 0 && fallback) {
    return fallback;
  }

  return next;
}

function simplifyDay(day: AdjustableDay): AdjustableDay {
  return {
    ...day,
    breakfast: replaceItems(day.breakfast, [{ from: /全麦面包|燕麦/, to: "鸡蛋 + 无糖豆浆" }], [
      { name: "鸡蛋" },
      { name: "无糖豆浆" },
    ]),
    lunch: replaceItems(day.lunch, [{ from: /鸡胸肉|牛肉|米饭|青菜/, to: "便当：鸡胸肉 + 青菜 + 半份米饭" }], [
      { name: "便当：鸡胸肉 + 青菜 + 半份米饭" },
    ]),
    dinner: replaceItems(day.dinner, [{ from: /豆腐蔬菜汤|青菜|米饭/, to: "番茄豆腐蔬菜汤" }], [
      { name: "番茄豆腐蔬菜汤" },
    ]),
    snack: replaceItems(day.snack, [{ from: /无糖酸奶/, to: "无糖酸奶" }], [{ name: "无糖酸奶" }]),
    notes: "已调整为更简单、准备负担更低的版本",
  };
}

function lowerCalories(day: AdjustableDay): AdjustableDay {
  return {
    ...day,
    lunch: replaceItems(day.lunch, [{ from: /米饭/, to: "半份米饭" }]),
    dinner: replaceItems(day.dinner, [{ from: /米饭/, to: "少量杂粮饭" }]),
    daily_estimated_calories: Math.max((day.daily_estimated_calories ?? 1600) - 150, 1200),
    notes: "已下调部分主食和总热量",
  };
}

function addVegetables(day: AdjustableDay): AdjustableDay {
  return {
    ...day,
    lunch: [...asMealItems(day.lunch), { name: "加一份绿叶菜" }],
    dinner: [...asMealItems(day.dinner), { name: "加一份凉拌蔬菜" }],
    notes: "已增加蔬菜份量",
  };
}

function addProtein(day: AdjustableDay): AdjustableDay {
  return {
    ...day,
    breakfast: [...asMealItems(day.breakfast), { name: "额外加一个鸡蛋" }],
    lunch: [...asMealItems(day.lunch), { name: "额外加一份鸡胸肉" }],
    daily_estimated_protein_g: (day.daily_estimated_protein_g ?? 90) + 15,
    notes: "已提高蛋白质摄入",
  };
}

function makeTakeoutFriendly(day: AdjustableDay): AdjustableDay {
  return {
    ...day,
    breakfast: [{ name: "便利店：茶叶蛋 + 无糖豆浆" }],
    lunch: [{ name: "外卖：鸡胸肉饭，备注少油少酱" }],
    dinner: [{ name: "外卖：豆腐蔬菜汤 + 一份青菜" }],
    snack: [{ name: "无糖酸奶或高蛋白酸奶" }],
    notes: "已改成更适合外卖/便利店执行的版本",
  };
}

function normalizeDays(plan: MealPlanWithDays): AdjustableDay[] {
  return plan.days.map((day) => ({
    plan_date: day.plan_date,
    breakfast: day.breakfast,
    lunch: day.lunch,
    dinner: day.dinner,
    snack: day.snack,
    daily_estimated_calories: day.daily_estimated_calories,
    daily_estimated_protein_g: day.daily_estimated_protein_g,
    notes: day.notes,
  }));
}

function normalizeAdjustmentPatch(input: MealPlanAdjustmentPatch): MealPlanAdjustmentPatch {
  const next: MealPlanAdjustmentPatch = {};

  if (input.simplify === true) {
    next.simplify = true;
  }
  if (input.reduce_calories === true) {
    next.reduce_calories = true;
  }
  if (input.increase_protein === true) {
    next.increase_protein = true;
  }
  if (input.increase_vegetables === true) {
    next.increase_vegetables = true;
  }
  if (input.takeout_friendly === true) {
    next.takeout_friendly = true;
  }
  if (Array.isArray(input.notes_for_regeneration)) {
    const notes = input.notes_for_regeneration
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
    if (notes.length > 0) {
      next.notes_for_regeneration = notes;
    }
  }

  return next;
}

export const adjustMealPlanTool: ToolDefinition<
  {
    user_id: string;
    source_plan: MealPlanWithDays;
    adjustment_patch: MealPlanAdjustmentPatch;
  },
  AdjustMealPlanResult
> = {
  name: "adjust_meal_plan",
  description: "基于已有日计划或周计划做结构化调整，输入必须是明确的 adjustment_patch。",
  async invoke(input) {
    const repository = new MealPlanRepository(getDatabase());
    const adjustmentPatch = normalizeAdjustmentPatch(input.adjustment_patch);
    if (Object.keys(adjustmentPatch).length === 0) {
      throw new Error("adjust_meal_plan requires at least one adjustment_patch field");
    }

    let days = normalizeDays(input.source_plan);
    const appliedChanges: string[] = [];

    if (adjustmentPatch.simplify) {
      days = days.map(simplifyDay);
      appliedChanges.push("已改成更简单、更容易执行的搭配");
    }
    if (adjustmentPatch.reduce_calories) {
      days = days.map(lowerCalories);
      appliedChanges.push("已下调部分主食和总热量");
    }
    if (adjustmentPatch.increase_vegetables) {
      days = days.map(addVegetables);
      appliedChanges.push("已为午餐和晚餐增加蔬菜");
    }
    if (adjustmentPatch.increase_protein) {
      days = days.map(addProtein);
      appliedChanges.push("已额外提高蛋白质来源");
    }
    if (adjustmentPatch.takeout_friendly) {
      days = days.map(makeTakeoutFriendly);
      appliedChanges.push("已替换为更适合外卖/便利店执行的版本");
    }

    const firstDay = days[0];
    const adjustedPlan = repository.create({
      user_id: input.user_id,
      plan_type: input.source_plan.plan_type,
      start_date: input.source_plan.start_date,
      end_date: input.source_plan.end_date,
      goal: input.source_plan.goal,
      constraints: {
        ...(input.source_plan.constraints ?? {}),
        adjustment_patch: adjustmentPatch,
      },
      daily_calorie_target: firstDay?.daily_estimated_calories ?? input.source_plan.daily_calorie_target,
      daily_protein_target: firstDay?.daily_estimated_protein_g ?? input.source_plan.daily_protein_target,
      plan_status: "draft",
      source: "tool_adjust_meal_plan",
      days,
    });

    if (!adjustedPlan) {
      throw new Error("Failed to adjust meal plan");
    }

    return {
      plan: adjustedPlan,
      applied_changes: appliedChanges,
      adjustment_patch: adjustmentPatch,
    };
  },
};
