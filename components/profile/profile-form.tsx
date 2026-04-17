"use client";

import { useEffect, useState, useTransition } from "react";

type ProfileFormState = {
  age: string;
  sex: string;
  height_cm: string;
  weight_kg: string;
  goal: string;
  activity_level: string;
  diet_preference: string;
  health_tags: string;
  avoid_foods: string;
  prefers_short_answers: boolean;
  prefers_simple_meals: boolean;
  budget_sensitive: boolean;
  prefers_takeout_solutions: boolean;
  preferred_meal_style: string;
  dislikes_strict_control: boolean;
};

const EMPTY_STATE: ProfileFormState = {
  age: "",
  sex: "female",
  height_cm: "",
  weight_kg: "",
  goal: "fat_loss",
  activity_level: "light",
  diet_preference: "balanced",
  health_tags: "",
  avoid_foods: "",
  prefers_short_answers: false,
  prefers_simple_meals: false,
  budget_sensitive: false,
  prefers_takeout_solutions: false,
  preferred_meal_style: "",
  dislikes_strict_control: false,
};

const BASIC_TEXT_FIELDS = [
  { key: "age", label: "年龄" },
  { key: "height_cm", label: "身高(cm)" },
  { key: "weight_kg", label: "体重(kg)" },
] as const;

const STRATEGY_TOGGLES = [
  { key: "prefers_short_answers", label: "希望回答更简短" },
  { key: "prefers_simple_meals", label: "更偏向简单好做的餐" },
  { key: "budget_sensitive", label: "比较在意预算" },
  { key: "prefers_takeout_solutions", label: "希望优先给外卖方案" },
  { key: "dislikes_strict_control", label: "不喜欢太严格的控制" },
] as const;

export function ProfileForm() {
  const [form, setForm] = useState<ProfileFormState>(EMPTY_STATE);
  const [message, setMessage] = useState("加载中...");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const response = await fetch("/api/profile");
      const payload = await response.json();
      if (payload.data) {
        setForm({
          age: String(payload.data.age ?? ""),
          sex: payload.data.sex ?? "female",
          height_cm: String(payload.data.height_cm ?? ""),
          weight_kg: String(payload.data.weight_kg ?? ""),
          goal: payload.data.goal ?? "fat_loss",
          activity_level: payload.data.activity_level ?? "light",
          diet_preference: payload.data.diet_preference ?? "balanced",
          health_tags: (payload.data.health_tags ?? []).join(", "),
          avoid_foods: (payload.data.avoid_foods ?? []).join(", "),
          prefers_short_answers: payload.data.strategy_preferences?.prefers_short_answers ?? false,
          prefers_simple_meals: payload.data.strategy_preferences?.prefers_simple_meals ?? false,
          budget_sensitive: payload.data.strategy_preferences?.budget_sensitive ?? false,
          prefers_takeout_solutions:
            payload.data.strategy_preferences?.prefers_takeout_solutions ?? false,
          preferred_meal_style: payload.data.strategy_preferences?.preferred_meal_style ?? "",
          dislikes_strict_control:
            payload.data.strategy_preferences?.dislikes_strict_control ?? false,
        });
        setMessage("已加载当前档案。");
      } else {
        setMessage("还没有档案，填写后即可开始分析。");
      }
    });
  }, []);

  function updateField<K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(formData: FormData) {
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        age: Number(formData.get("age")) || null,
        sex: formData.get("sex"),
        height_cm: Number(formData.get("height_cm")) || null,
        weight_kg: Number(formData.get("weight_kg")) || null,
        goal: formData.get("goal"),
        activity_level: formData.get("activity_level"),
        diet_preference: formData.get("diet_preference"),
        health_tags: String(formData.get("health_tags") ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        avoid_foods: String(formData.get("avoid_foods") ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        prefers_short_answers: formData.get("prefers_short_answers") === "on",
        prefers_simple_meals: formData.get("prefers_simple_meals") === "on",
        budget_sensitive: formData.get("budget_sensitive") === "on",
        prefers_takeout_solutions: formData.get("prefers_takeout_solutions") === "on",
        preferred_meal_style: String(formData.get("preferred_meal_style") ?? "").trim() || null,
        dislikes_strict_control: formData.get("dislikes_strict_control") === "on",
      }),
    });

    const payload = await response.json();
    setMessage(
      payload.success
        ? `档案已更新，当前版本 ${payload.data.profile_version}。`
        : payload.error?.message ?? "更新失败。",
    );
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <form
        action={(formData) => startTransition(async () => handleSubmit(formData))}
        className="rounded-[28px] border border-[var(--border)] bg-white/85 p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {BASIC_TEXT_FIELDS.map(({ key, label }) => (
            <label key={key} className="grid gap-2 text-sm">
              <span>{label}</span>
              <input
                name={key}
                value={form[key]}
                onChange={(event) => updateField(key, event.target.value)}
                className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
              />
            </label>
          ))}

          <label className="grid gap-2 text-sm">
            <span>性别</span>
            <select
              name="sex"
              value={form.sex}
              onChange={(event) => updateField("sex", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            >
              <option value="female">女</option>
              <option value="male">男</option>
              <option value="other">其他</option>
            </select>
          </label>

          <label className="grid gap-2 text-sm">
            <span>目标</span>
            <select
              name="goal"
              value={form.goal}
              onChange={(event) => updateField("goal", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            >
              <option value="fat_loss">减脂</option>
              <option value="muscle_gain">增肌</option>
              <option value="weight_maintenance">维持体重</option>
            </select>
          </label>

          <label className="grid gap-2 text-sm">
            <span>活动量</span>
            <select
              name="activity_level"
              value={form.activity_level}
              onChange={(event) => updateField("activity_level", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            >
              <option value="low">低</option>
              <option value="light">轻</option>
              <option value="moderate">中</option>
              <option value="high">高</option>
            </select>
          </label>

          <label className="grid gap-2 text-sm">
            <span>饮食偏好</span>
            <select
              name="diet_preference"
              value={form.diet_preference}
              onChange={(event) => updateField("diet_preference", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            >
              <option value="balanced">均衡</option>
              <option value="high_protein">高蛋白</option>
              <option value="low_carb">低碳</option>
              <option value="vegetarian">素食</option>
              <option value="flexitarian">弹性素食</option>
            </select>
          </label>

          <label className="md:col-span-2 grid gap-2 text-sm">
            <span>健康标签，逗号分隔</span>
            <input
              name="health_tags"
              value={form.health_tags}
              onChange={(event) => updateField("health_tags", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            />
          </label>

          <label className="md:col-span-2 grid gap-2 text-sm">
            <span>避免食物，逗号分隔</span>
            <input
              name="avoid_foods"
              value={form.avoid_foods}
              onChange={(event) => updateField("avoid_foods", event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            />
          </label>
        </div>

        <div className="mt-8 rounded-[24px] border border-[var(--border)] bg-[#fffaf4] p-5">
          <p className="text-sm font-semibold text-neutral-800">对话与方案偏好</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {STRATEGY_TOGGLES.map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  name={key}
                  checked={form[key]}
                  onChange={(event) => updateField(key, event.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}

            <label className="md:col-span-2 grid gap-2 text-sm">
              <span>偏好的餐食风格</span>
              <input
                name="preferred_meal_style"
                value={form.preferred_meal_style}
                onChange={(event) => updateField("preferred_meal_style", event.target.value)}
                placeholder="例如：家常、清淡、便利店、日式"
                className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-6 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white"
        >
          {isPending ? "保存中..." : "保存档案"}
        </button>
      </form>

      <aside className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-neutral-500">
          档案状态
        </p>
        <p className="mt-4 text-sm leading-7 text-neutral-700">{message}</p>
        <p className="mt-6 text-sm leading-7 text-neutral-700">
          MVP 阶段当前会用这份档案驱动单餐分析、日报和计划生成。
        </p>
        <p className="mt-4 text-sm leading-7 text-neutral-700">
          下方这些偏好会跨会话保存，智能体后续会按你的风格调整回复和建议。
        </p>
      </aside>
    </section>
  );
}
