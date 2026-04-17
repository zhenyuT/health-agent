import { createId } from "@/lib/data/repositories/helpers";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";
import type { ToolDefinition } from "@/lib/tools/registry/tool-types";

type ProposeProfileUpdateInput = {
  domain: PendingConfirmation["domain"];
  patch: Record<string, unknown>;
  affected_fields: string[];
  title?: string;
  message?: string;
};

export type ProposeProfileUpdateResult = {
  confirmation: PendingConfirmation;
};

function fallbackTitle(domain: PendingConfirmation["domain"]) {
  switch (domain) {
    case "user_identity":
      return "确认更新称呼";
    case "health_profile":
      return "确认更新健康档案";
    case "strategy_preferences":
      return "确认更新偏好";
  }
}

function fallbackMessage(input: ProposeProfileUpdateInput) {
  switch (input.domain) {
    case "user_identity":
      return "我整理出一条新的称呼设置，确认后会在后续对话中使用。";
    case "health_profile":
      return "我整理出一条健康档案更新，确认后会写入你的档案。";
    case "strategy_preferences":
      return "我整理出一条新的对话或方案偏好，确认后会用于后续建议。";
  }
}

export const proposeProfileUpdateTool: ToolDefinition<
  ProposeProfileUpdateInput,
  ProposeProfileUpdateResult
> = {
  name: "propose_profile_update",
  description:
    "生成待确认的资料更新提案，不直接写入用户信息。必须提供 domain、patch、affected_fields。示例：更新昵称时传 {domain:'user_identity', patch:{nickname:'小宇'}, affected_fields:['nickname']}。",
  async invoke(input) {
    return {
      confirmation: {
        id: createId("confirm"),
        kind: "profile_update",
        domain: input.domain,
        title: input.title?.trim() || fallbackTitle(input.domain),
        message: input.message?.trim() || fallbackMessage(input),
        patch: input.patch,
        affected_fields: input.affected_fields,
        status: "pending",
      },
    };
  },
};
