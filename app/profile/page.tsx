import { PageShell } from "@/components/shared/page-shell";
import { ProfileForm } from "@/components/profile/profile-form";
import { requirePageAuth } from "@/lib/server/page-auth";

export default async function ProfilePage() {
  const currentUser = await requirePageAuth();

  return (
    <PageShell
      title="健康档案"
      description="填写并保存档案后，单餐分析、计划生成和日报都会自动带上你的个人约束。"
      currentUser={{ username: currentUser.username ?? currentUser.id, nickname: currentUser.nickname }}
    >
      <ProfileForm />
    </PageShell>
  );
}
