import { PageShell } from "@/components/shared/page-shell";
import { ChatExperience } from "@/components/chat/chat-experience";
import { requirePageAuth } from "@/lib/server/page-auth";

export default async function ChatPage() {
  const currentUser = await requirePageAuth();

  return (
    <PageShell
      title="聊天与分析"
      description="这里已经接到主智能体入口。可以直接分析一餐、记录饮食、生成总结或让系统给你做计划。"
      currentUser={{ username: currentUser.username ?? currentUser.id, nickname: currentUser.nickname }}
    >
      <ChatExperience
        currentUser={{
          id: currentUser.id,
          username: currentUser.username ?? currentUser.id,
          nickname: currentUser.nickname,
        }}
      />
    </PageShell>
  );
}
