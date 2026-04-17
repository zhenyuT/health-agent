"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function UserMenu(props: { username: string; nickname?: string | null }) {
  const { username, nickname } = props;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST",
    });

    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-full border border-[var(--border)] bg-white/80 px-4 py-2">
      <div className="text-sm text-neutral-700">
        <span className="font-medium text-neutral-950">{nickname || username}</span>
        <span className="ml-2 text-neutral-500">@{username}</span>
      </div>
      <button
        type="button"
        onClick={() => startTransition(async () => handleLogout())}
        disabled={isPending}
        className="rounded-full border border-[var(--border)] bg-white px-3 py-1.5 text-xs text-neutral-700"
      >
        {isPending ? "退出中..." : "退出登录"}
      </button>
    </div>
  );
}
