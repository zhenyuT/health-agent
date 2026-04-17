"use client";

import { useEffect, useState, useTransition } from "react";
import type { MealPlanAdjustmentPatch } from "@/lib/shared/types/tool-results";

type PlanDayView = {
  id?: string;
  plan_date: string;
  breakfast?: unknown;
  lunch?: unknown;
  dinner?: unknown;
  snack?: unknown;
  daily_estimated_calories?: number | null;
  daily_estimated_protein_g?: number | null;
  notes?: string | null;
  [key: string]: unknown;
};

type PlanView = {
  id?: string;
  plan_type?: "daily" | "weekly";
  start_date?: string;
  end_date?: string;
  goal?: string | null;
  daily_calorie_target?: number | null;
  daily_protein_target?: number | null;
  days?: PlanDayView[];
};

export function PlanGenerator() {
  const [planType, setPlanType] = useState<"daily" | "weekly">("weekly");
  const [date, setDate] = useState("2026-04-12");
  const [result, setResult] = useState<PlanView | null>(null);
  const [adjustmentSummary, setAdjustmentSummary] = useState<string[]>([]);
  const [adjustmentPatch, setAdjustmentPatch] = useState<MealPlanAdjustmentPatch>({});
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [hasLoadedInitialPlan, setHasLoadedInitialPlan] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function fetchPlan(params?: { plan_type?: "daily" | "weekly"; date?: string }) {
    const searchParams = new URLSearchParams();
    if (params?.plan_type) {
      searchParams.set("plan_type", params.plan_type);
    }
    if (params?.date) {
      searchParams.set("date", params.date);
    }

    const response = await fetch(
      `/api/plan/generate${searchParams.size > 0 ? `?${searchParams.toString()}` : ""}`,
      {
        cache: "no-store",
      },
    );
    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: { plan?: PlanView | null };
    };

    setAdjustmentSummary([]);
    return payload.data?.plan ?? null;
  }

  async function generatePlan() {
    const response = await fetch("/api/plan/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_type: planType,
        date,
        start_date: date,
        profile: { goal: "fat_loss" },
      }),
    });
    const payload = await response.json();
    const nextPlan = (payload.data?.plan as PlanView | null) ?? null;
    setResult(nextPlan);
    setAdjustmentSummary([]);

    if (nextPlan?.plan_type) {
      setPlanType(nextPlan.plan_type);
    }
    if (nextPlan?.start_date) {
      setDate(nextPlan.start_date);
    }
  }

  async function adjustPlan() {
    if (!result || Object.keys(adjustmentPatch).length === 0) {
      return;
    }

    const response = await fetch("/api/plan/adjust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_plan: result,
        adjustment_patch: adjustmentPatch,
      }),
    });
    const payload = await response.json();
    const nextPlan = (payload.data?.plan as PlanView | null) ?? null;
    const nextAdjustmentSummary = Array.isArray(payload.data?.applied_changes)
      ? payload.data.applied_changes.filter(
          (item: unknown): item is string => typeof item === "string" && item.trim().length > 0,
        )
      : [];
    setResult(nextPlan);
    setAdjustmentSummary(nextAdjustmentSummary);
    setAdjustmentPatch({});

    if (nextPlan?.start_date) {
      setDate(nextPlan.start_date);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    async function loadLatestPlan() {
      const plan = await fetchPlan();
      if (isCancelled) {
        return;
      }

      setResult(plan);
      if (plan?.plan_type) {
        setPlanType(plan.plan_type);
      }
      if (plan?.start_date) {
        setDate(plan.start_date);
      }
      setHasLoadedInitialPlan(true);
    }

    void loadLatestPlan();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedInitialPlan) {
      return;
    }

    let isCancelled = false;

    async function loadMatchingPlan() {
      const plan = await fetchPlan({ plan_type: planType, date });
      if (isCancelled) {
        return;
      }

      setResult(plan);
    }

    void loadMatchingPlan();

    return () => {
      isCancelled = true;
    };
  }, [planType, date, hasLoadedInitialPlan]);

  function formatMealItems(value: unknown) {
    if (!Array.isArray(value) || value.length === 0) {
      return "未安排";
    }

    return value
      .map((item) => {
        if (item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string") {
          return (item as { name: string }).name;
        }

        return typeof item === "string" ? item : "未命名食物";
      })
      .join(" / ");
  }

  function renderMealRow(label: string, value: unknown) {
    return (
      <div className="grid gap-1 rounded-2xl bg-[#fffaf4] px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{label}</p>
        <p className="text-sm leading-6 text-neutral-800">{formatMealItems(value)}</p>
      </div>
    );
  }

  function toggleAdjustment(key: keyof MealPlanAdjustmentPatch) {
    setAdjustmentPatch((current) => {
      if (current[key] === true) {
        const next = { ...current };
        delete next[key];
        return next;
      }

      return {
        ...current,
        [key]: true,
      };
    });
  }

  function isAdjustmentEnabled(key: keyof MealPlanAdjustmentPatch) {
    return adjustmentPatch[key] === true;
  }

  const effectiveSelectedDay =
    result?.days?.some((day) => day.plan_date === selectedDay)
      ? selectedDay
      : (result?.days?.[0]?.plan_date ?? null);

  const visibleDays =
    result?.plan_type === "weekly" && effectiveSelectedDay
      ? (result.days ?? []).filter((day) => day.plan_date === effectiveSelectedDay)
      : (result?.days ?? []);

  return (
    <section className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
      <div className="rounded-[28px] border border-[var(--border)] bg-white/85 p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <label className="grid gap-2 text-sm">
          <span>计划类型</span>
          <select
            value={planType}
            onChange={(event) => setPlanType(event.target.value as "daily" | "weekly")}
            className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
          >
            <option value="daily">单日</option>
            <option value="weekly">一周</option>
          </select>
        </label>

        <label className="mt-4 grid gap-2 text-sm">
          <span>{planType === "weekly" ? "开始日期" : "计划日期"}</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
          />
        </label>

        <button
          type="button"
          onClick={() => startTransition(async () => generatePlan())}
          disabled={isPending}
          className="mt-6 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white"
        >
          {isPending ? "生成中..." : "生成计划"}
        </button>

        <div className="mt-6 border-t border-[var(--border)] pt-6">
          <div className="grid gap-2 text-sm">
            <span>基于当前计划再调整</span>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => toggleAdjustment("simplify")}
                className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                  isAdjustmentEnabled("simplify")
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-[var(--border)] bg-[#fffaf4] text-neutral-800"
                }`}
              >
                更简单、更省事
              </button>
              <button
                type="button"
                onClick={() => toggleAdjustment("reduce_calories")}
                className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                  isAdjustmentEnabled("reduce_calories")
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-[var(--border)] bg-[#fffaf4] text-neutral-800"
                }`}
              >
                降低总热量
              </button>
              <button
                type="button"
                onClick={() => toggleAdjustment("increase_protein")}
                className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                  isAdjustmentEnabled("increase_protein")
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-[var(--border)] bg-[#fffaf4] text-neutral-800"
                }`}
              >
                增加蛋白质
              </button>
              <button
                type="button"
                onClick={() => toggleAdjustment("increase_vegetables")}
                className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                  isAdjustmentEnabled("increase_vegetables")
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-[var(--border)] bg-[#fffaf4] text-neutral-800"
                }`}
              >
                增加蔬菜
              </button>
              <button
                type="button"
                onClick={() => toggleAdjustment("takeout_friendly")}
                className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                  isAdjustmentEnabled("takeout_friendly")
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-[var(--border)] bg-[#fffaf4] text-neutral-800"
                }`}
              >
                更适合外卖/便利店
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => startTransition(async () => adjustPlan())}
            disabled={isPending || !result || Object.keys(adjustmentPatch).length === 0}
            className="mt-4 rounded-full border border-[var(--border)] bg-white px-5 py-3 text-sm font-medium text-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "调整中..." : "调整当前计划"}
          </button>
        </div>
      </div>

      <div className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        {result ? (
          <div className="grid gap-4">
            <div className="rounded-2xl bg-white/80 p-4 text-sm leading-7">
              <p>计划类型：{result.plan_type === "weekly" ? "周计划" : "日计划"}</p>
              <p>
                计划周期：
                {result.start_date ?? "-"}
                {result.end_date && result.end_date !== result.start_date ? ` 至 ${result.end_date}` : ""}
              </p>
              <p>目标：{result.goal ?? "未设置"}</p>
              <p>热量目标：{result.daily_calorie_target ?? "-"} kcal</p>
              <p>蛋白目标：{result.daily_protein_target ?? "-"} g</p>
            </div>

            {adjustmentSummary.length > 0 ? (
              <div className="rounded-[24px] border border-[var(--border)] bg-[#fff7ec] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
                  本次调整
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {adjustmentSummary.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-white px-3 py-2 text-sm text-neutral-800 shadow-[0_6px_18px_rgba(88,68,46,0.08)]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {result.plan_type === "weekly" && result.days && result.days.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {result.days.map((day, index) => (
                  <button
                    key={day.id ?? day.plan_date}
                    type="button"
                    onClick={() => setSelectedDay(day.plan_date)}
                    className={`rounded-full px-4 py-2 text-sm ${
                      effectiveSelectedDay === day.plan_date
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border)] bg-white text-neutral-700"
                    }`}
                  >
                    {`Day ${index + 1}`}
                  </button>
                ))}
              </div>
            ) : null}

            {visibleDays.map((day) => (
              <div key={day.id ?? day.plan_date} className="rounded-[24px] bg-white/80 p-5 text-sm shadow-[0_10px_30px_rgba(88,68,46,0.06)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-neutral-900">{day.plan_date}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-neutral-500">
                      {result.plan_type === "weekly" ? "计划日" : "当日安排"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface)] px-4 py-2 text-right text-xs leading-6 text-neutral-700">
                    <p>热量：{day.daily_estimated_calories ?? "-"} kcal</p>
                    <p>蛋白：{day.daily_estimated_protein_g ?? "-"} g</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3">
                  {renderMealRow("早餐", day.breakfast)}
                  {renderMealRow("午餐", day.lunch)}
                  {renderMealRow("晚餐", day.dinner)}
                  {renderMealRow("加餐", day.snack)}
                </div>

                {day.notes ? (
                  <div className="mt-4 rounded-2xl border border-[var(--border)] bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">备注</p>
                    <p className="mt-1 text-sm leading-6 text-neutral-700">{day.notes}</p>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-700">当前条件下还没有已生成的计划，可以直接生成一份。</p>
        )}
      </div>
    </section>
  );
}
