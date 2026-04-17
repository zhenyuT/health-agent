import { getDatabase } from "@/lib/data/db/client";
import { AgentSessionRepository } from "@/lib/data/repositories/agent-session-repository";
import { unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET() {
  try {
    const currentUser = await requireCurrentAuthUser();
    const repository = new AgentSessionRepository(getDatabase());
    const session = repository.findLatestByUserId(currentUser.id);

    return ok({
      session: session
        ? {
            id: session.id,
            title: session.title,
            current_intent: session.current_intent,
            current_state: session.current_state,
            session_status: session.session_status,
            updated_at: session.updated_at,
            last_user_message: session.last_user_message,
            last_agent_response: session.last_agent_response,
          }
        : null,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
