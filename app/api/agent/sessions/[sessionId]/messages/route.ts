import { getDatabase } from "@/lib/data/db/client";
import { AgentMessageRepository } from "@/lib/data/repositories/agent-message-repository";
import { SessionService } from "@/lib/agent/session/session-service";
import { unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { sessionId } = await context.params;
    const session = new SessionService().getSessionForUser(currentUser.id, sessionId);

    if (!session) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    return ok({
      session: {
        id: session.id,
        title: session.title,
        updated_at: session.updated_at,
      },
      messages: new AgentMessageRepository(getDatabase()).listBySessionId(sessionId),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
