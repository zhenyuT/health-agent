import { PageShell } from "@/components/shared/page-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { redirectIfAuthenticated } from "@/lib/server/page-auth";

export default async function LoginPage() {
  await redirectIfAuthenticated();

  return (
    <PageShell
      title="登录食品健康智能体"
      description="先登录，再查看属于你的健康档案、聊天会话、饮食记录和报告。"
    >
      <AuthForm />
    </PageShell>
  );
}
