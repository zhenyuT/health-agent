import { PageShell } from "@/components/shared/page-shell";
import { DailyReport } from "@/components/report/daily-report";
import { requirePageAuth } from "@/lib/server/page-auth";

export default async function ReportPage() {
  const currentUser = await requirePageAuth();

  return (
    <PageShell
      title="今日总结"
      description="这里会聚合当日记录，输出宏量营养、主要问题点和明日建议。"
      currentUser={{ username: currentUser.username ?? currentUser.id, nickname: currentUser.nickname }}
    >
      <DailyReport />
    </PageShell>
  );
}
