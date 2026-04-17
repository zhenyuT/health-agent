"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Mode = "login" | "register";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("tianzhenyu");
  const [password, setPassword] = useState("123");
  const [message, setMessage] = useState("默认账户：tianzhenyu / 123");
  const [isPending, startTransition] = useTransition();

  async function submit() {
    const response = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const payload = await response.json();

    if (!response.ok || !payload.success) {
      setMessage(payload.error?.message ?? "操作失败。");
      return;
    }

    router.replace("/chat");
    router.refresh();
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-[28px] border border-[var(--border)] bg-white/90 p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <div className="flex gap-2 rounded-full bg-[#f4e9db] p-1">
          {(["login", "register"] as const).map((nextMode) => (
            <button
              key={nextMode}
              type="button"
              onClick={() => {
                setMode(nextMode);
                setMessage(
                  nextMode === "login"
                    ? "默认账户：tianzhenyu / 123"
                    : "账号需英文开头，可包含数字和下划线。",
                );
              }}
              className={`flex-1 rounded-full px-4 py-2 text-sm ${
                mode === nextMode ? "bg-white text-neutral-950" : "text-neutral-600"
              }`}
            >
              {nextMode === "login" ? "登录" : "注册"}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">
            <span>账号</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="tianzhenyu"
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span>密码</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3"
            />
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={() => startTransition(async () => submit())}
            className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white"
          >
            {isPending ? "处理中..." : mode === "login" ? "登录" : "创建账号"}
          </button>
        </div>
      </div>

      <div className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-neutral-500">
          说明
        </p>
        <div className="mt-5 grid gap-3 text-sm leading-7 text-neutral-700">
          <p>登录后状态保留 30 天，服务端通过 httpOnly cookie 管理。</p>
          <p>每个用户拥有独立健康档案、饮食记录、报告和会话列表。</p>
          <p>聊天里的长期记忆跨会话共享，工作记忆只在当前会话内生效。</p>
          <p className="rounded-2xl bg-white/80 px-4 py-3 text-neutral-800">{message}</p>
        </div>
      </div>
    </section>
  );
}
