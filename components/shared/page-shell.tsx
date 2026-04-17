import Link from "next/link";
import type { ReactNode } from "react";

import { UserMenu } from "@/components/shared/user-menu";

type PageShellProps = {
  title: string;
  description: string;
  children?: ReactNode;
  currentUser?: {
    username: string;
    nickname?: string | null;
  };
};

const navigation = [
  { href: "/", label: "工程底座" },
  { href: "/profile", label: "健康档案" },
  { href: "/chat", label: "聊天分析" },
  { href: "/plan", label: "饮食计划" },
  { href: "/report", label: "今日总结" },
];

export function PageShell({ title, description, children, currentUser }: PageShellProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap items-center gap-3 rounded-full border border-[var(--border)] bg-white/70 px-4 py-3 backdrop-blur">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm text-neutral-700 transition hover:bg-white hover:text-neutral-950"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {currentUser ? (
          <UserMenu username={currentUser.username} nickname={currentUser.nickname} />
        ) : null}
      </div>

      <section className="rounded-[36px] border border-[var(--border)] bg-[var(--surface)] p-8 shadow-[0_24px_80px_rgba(88,68,46,0.10)]">
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-neutral-500">
          Health Agent MVP
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-neutral-700">{description}</p>
      </section>

      {children ? children : null}
    </main>
  );
}
