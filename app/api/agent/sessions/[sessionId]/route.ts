import { SessionService } from "@/lib/agent/session/session-service";
import { readJsonBody, unauthorized } from "@/lib/server/api";
import { UnauthorizedError, requireCurrentAuthUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/shared/utils/api-response";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { sessionId } = await context.params;
    const body = await readJsonBody<{ title?: string }>(request);
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 40) : "";
    const sessionService = new SessionService();
    const session = sessionService.getSessionForUser(currentUser.id, sessionId);

    if (!session) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    const updated = sessionService.updateSession(sessionId, { title: title || null });
    return ok({
      session: updated
        ? {
            id: updated.id,
            title: updated.title,
            updated_at: updated.updated_at,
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const currentUser = await requireCurrentAuthUser();
    const { sessionId } = await context.params;
    const sessionService = new SessionService();
    const session = sessionService.getSessionForUser(currentUser.id, sessionId);

    if (!session) {
      return fail({ code: "SESSION_NOT_FOUND", message: "会话不存在。" }, 404);
    }

    await sessionService.deleteSessionForUser(currentUser.id, sessionId);
    return ok({ deleted: true, session_id: sessionId });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return unauthorized();
    }

    throw error;
  }
}
