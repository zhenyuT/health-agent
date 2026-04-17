"use client";

import { useState, useTransition } from "react";

type DailyReportView = {
  summary_text: string;
  [key: string]: unknown;
};

export function DailyReport() {
  const [date, setDate] = useState("2026-04-11");
  const [result, setResult] = useState<DailyReportView | null>(null);
  const [weeklyResult, setWeeklyResult] = useState<Record<string, unknown> | null>(null);
  const [isPending, startTransition] = useTransition();

  async function loadReport() {
    const response = await fetch(`/api/report/daily?date=${date}`);
    const payload = await response.json();
    setResult(payload.data?.summary ?? null);
  }

  async function loadWeeklyReview() {
    const response = await fetch(`/api/report/weekly?week_start=${date}`);
    const payload = await response.json();
    setWeeklyResult(payload.data?.review ?? null);
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
      <div className="rounded-[28px] border border-[var(--border)] bg-white/85 p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <label className="grid gap-2 text-sm">
          <span>日期</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
          />
        </label>
        <button
          type="button"
          onClick={() => startTransition(async () => loadReport())}
          disabled={isPending}
          className="mt-6 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white"
        >
          {isPending ? "生成中..." : "生成总结"}
        </button>
        <button
          type="button"
          onClick={() => startTransition(async () => loadWeeklyReview())}
          disabled={isPending}
          className="mt-3 rounded-full border border-[var(--border)] bg-white px-5 py-3 text-sm font-medium text-neutral-700"
        >
          {isPending ? "处理中..." : "生成周复盘"}
        </button>
      </div>

      <div className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        {result ? (
          <div className="grid gap-4 text-sm">
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="font-medium">总结</p>
              <p className="mt-2 leading-7">{result.summary_text}</p>
            </div>
            <pre className="overflow-auto rounded-2xl bg-white/80 p-4 text-xs">
              {JSON.stringify(result, null, 2)}
            </pre>
            {weeklyResult ? (
              <pre className="overflow-auto rounded-2xl bg-white/80 p-4 text-xs">
                {JSON.stringify(weeklyResult, null, 2)}
              </pre>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-neutral-700">生成后会展示当日汇总、问题点和下一步建议。</p>
        )}
      </div>
    </section>
  );
}
