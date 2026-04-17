import { getDatabase } from "@/lib/data/db/client";
import { AgentSessionRepository } from "@/lib/data/repositories/agent-session-repository";
import { SessionService } from "@/lib/agent/session/session-service";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { ok } from "@/lib/shared/utils/api-response";

export async function GET() {
  try {
    const currentUser = await requireCurrentAuthUser();
    const sessions = new AgentSessionRepository(getDatabase()).listByUserId(currentUser.id);

    return ok({
      sessions: sessions.map((session) => ({
        id: session.id,
        title: session.title,
        session_status: session.session_status,
        current_intent: session.current_intent,
        current_state: session.current_state,
        last_user_message: session.last_user_message,
        last_agent_response: session.last_agent_response,
        updated_at: session.updated_at,
        created_at: session.created_at,
      })),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const body = await readJsonBody<{ title?: string }>(request);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const session = new SessionService().createSession(currentUser.id, title || null);

    return ok({
      session: {
        id: session.id,
        title: session.title,
        session_status: session.session_status,
        current_intent: session.current_intent,
        current_state: session.current_state,
        updated_at: session.updated_at,
        created_at: session.created_at,
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
