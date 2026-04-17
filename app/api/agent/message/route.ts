import { getDatabase } from "@/lib/data/db/client";
import { AgentWorkflowError, runAgentWorkflow } from "@/lib/agent/run-agent";
import { AgentMessageRepository } from "@/lib/data/repositories/agent-message-repository";
import { AgentSessionRepository } from "@/lib/data/repositories/agent-session-repository";
import { SessionService } from "@/lib/agent/session/session-service";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";
import { fail, ok } from "@/lib/shared/utils/api-response";
import { debugLog } from "@/lib/shared/utils/debug";

function deriveSessionTitle(message: string) {
  return message.replace(/\s+/g, " ").trim().slice(0, 20) || "新会话";
}

function persistConversationSuccess(input: {
  sessionId: string;
  userId: string;
  userMessage: string;
  answer: string;
  status: string | null | undefined;
  data: Record<string, unknown>;
  pendingConfirmations: PendingConfirmation[];
  trace: unknown;
  messageRepository: AgentMessageRepository;
  sessionRepository: AgentSessionRepository;
}) {
  input.messageRepository.create({
    session_id: input.sessionId,
    user_id: input.userId,
    role: "user",
    content: input.userMessage,
  });
  input.messageRepository.create({
    session_id: input.sessionId,
    user_id: input.userId,
    role: "assistant",
    content: input.answer,
    meta: {
      status: input.status ?? null,
      data: input.data,
      pending_confirmations: input.pendingConfirmations,
      trace: input.trace,
    },
  });

  const session = input.sessionRepository.findByIdAndUserId(input.sessionId, input.userId);
  if (session && !session.title) {
    input.sessionRepository.updateSession(input.sessionId, {
      title: deriveSessionTitle(input.userMessage),
    });
  }
}

function persistConversationFailure(input: {
  sessionId: string;
  userId: string;
  userMessage: string;
  errorMessage: string;
  trace?: unknown;
  messageRepository: AgentMessageRepository;
  sessionRepository: AgentSessionRepository;
}) {
  input.messageRepository.create({
    session_id: input.sessionId,
    user_id: input.userId,
    role: "user",
    content: input.userMessage,
  });
  input.messageRepository.create({
    session_id: input.sessionId,
    user_id: input.userId,
    role: "assistant",
    content: input.errorMessage,
    meta: {
      status: "failed",
      error: {
        message: input.errorMessage,
      },
      trace: input.trace ?? [],
    },
  });

  input.sessionRepository.updateSession(input.sessionId, {
    title: deriveSessionTitle(input.userMessage),
    session_status: "active",
    current_state: "failed",
    last_user_message: input.userMessage,
    last_agent_response: input.errorMessage,
  });
}

export async function POST(request: Request) {
  const body = await readJsonBody<{
    session_id?: string;
    message?: string;
    stream?: boolean;
  }>(
    request,
  );

  if (!body?.message) {
    return fail({ code: "MISSING_MESSAGE", message: "message 为必填。" });
  }

  try {
    const user = await requireCurrentAuthUser();
    const message = body.message;
    debugLog("received user message", {
      user_id: user.id,
      session_id: body.session_id ?? null,
      stream: Boolean(body.stream),
      message,
    });
    const database = getDatabase();
    const messageRepository = new AgentMessageRepository(database);
    const sessionRepository = new AgentSessionRepository(database);
    const sessionService = new SessionService();
    const ensuredSession = sessionService.ensureSession(user.id, body.session_id);

    if (body.stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: string, data: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`event: ${event}\n`));
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
          };

          try {
            send("status", {
              type: "status",
              stage: "load_context",
              message: "开始处理你的消息",
            });

            const result = await runAgentWorkflow(
              {
                user_id: user.id,
                session_id: ensuredSession.id,
                message,
              },
              {
                onStatus(statusMessage, detail) {
                  send("status", {
                    type: "status",
                    stage: "agent_loop",
                    message: statusMessage,
                    detail,
                  });
                },
                onTrace(event) {
                  send("trace", event as unknown as Record<string, unknown>);
                },
              },
            );

            persistConversationSuccess({
              sessionId: result.session_id,
              userId: user.id,
              userMessage: message,
              answer: result.response?.answer ?? "",
              status: result.response?.status ?? null,
              data: result.response?.data ?? {},
              pendingConfirmations: result.response?.pending_confirmations ?? [],
              trace: result.trace,
              messageRepository,
              sessionRepository,
            });

            send("result", {
              session_id: result.session_id,
              memory_snapshot: result.long_term_memory ?? {},
              ...result.response,
              trace: result.trace,
            });
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "聊天请求处理失败。";
            persistConversationFailure({
              sessionId: ensuredSession.id,
              userId: user.id,
              userMessage: message,
              errorMessage,
              trace: error instanceof AgentWorkflowError ? error.trace : [],
              messageRepository,
              sessionRepository,
            });
            send("error", {
              message: errorMessage,
              session_id: ensuredSession.id,
              trace: error instanceof AgentWorkflowError ? error.trace : [],
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    try {
      const result = await runAgentWorkflow({
        user_id: user.id,
        session_id: ensuredSession.id,
        message,
      });

      persistConversationSuccess({
        sessionId: result.session_id,
        userId: user.id,
        userMessage: message,
        answer: result.response?.answer ?? "",
        status: result.response?.status ?? null,
        data: result.response?.data ?? {},
        pendingConfirmations: result.response?.pending_confirmations ?? [],
        trace: result.trace,
        messageRepository,
        sessionRepository,
      });

      return ok({
        session_id: result.session_id,
        memory_snapshot: result.long_term_memory ?? {},
        ...result.response,
        trace: result.trace,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "聊天请求处理失败。";
      persistConversationFailure({
        sessionId: ensuredSession.id,
        userId: user.id,
        userMessage: message,
        errorMessage,
        trace: error instanceof AgentWorkflowError ? error.trace : [],
        messageRepository,
        sessionRepository,
      });
      throw error;
    }
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    if (error instanceof Error && error.message === "SESSION_NOT_FOUND") {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    if (error instanceof Error && error.message === "SESSION_FORBIDDEN") {
      return fail({ code: "SESSION_FORBIDDEN", message: "你不能访问这个会话。" }, 403);
    }

    const message = error instanceof Error ? error.message : "聊天请求处理失败。";
    return fail({ code: "AGENT_MESSAGE_FAILED", message }, 500);
  }
}
