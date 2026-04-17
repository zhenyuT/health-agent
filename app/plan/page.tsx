import { PageShell } from "@/components/shared/page-shell";
import { PlanGenerator } from "@/components/plan/plan-generator";
import { requirePageAuth } from "@/lib/server/page-auth";

export default async function PlanPage() {
  const currentUser = await requirePageAuth();

  return (
    <PageShell
      title="饮食计划"
      description="这里可以直接生成日计划或周计划。当前计划仍以 MVP mock 食物库为基础，但已走真实后端链路。"
      currentUser={{ username: currentUser.username ?? currentUser.id, nickname: currentUser.nickname }}
    >
      <PlanGenerator />
    </PageShell>
  );
}
