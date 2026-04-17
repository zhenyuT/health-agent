import { getDatabase } from "@/lib/data/db/client";
import { AgentSessionRepository } from "@/lib/data/repositories/agent-session-repository";
import { createId } from "@/lib/data/repositories/helpers";
import { UserRepository } from "@/lib/data/repositories/user-repository";
import { FileLongTermMemoryStore } from "@/lib/memory/long-term/file-long-term-memory-store";
import type { SessionUpdateInput } from "@/lib/agent/types";

export class SessionService {
  private readonly database = getDatabase();
  private readonly repository = new AgentSessionRepository(this.database);
  private readonly userRepository = new UserRepository(this.database);
  private readonly longTermMemoryStore = new FileLongTermMemoryStore();

  async getLongTermMemory(sessionId: string) {
    const records = await this.longTermMemoryStore.list(sessionId);
    return Object.fromEntries(records.map((record) => [record.key, record.value]));
  }

  async writeLongTermMemory(sessionId: string, key: string, value: unknown) {
    return this.longTermMemoryStore.set(sessionId, key, value);
  }

  async deleteLongTermMemory(sessionId: string, key: string) {
    return this.longTermMemoryStore.delete(sessionId, key);
  }

  async clearLongTermMemory(sessionId: string) {
    await this.longTermMemoryStore.clearSession(sessionId);
  }

  ensureSession(userId: string, sessionId?: string) {
    this.userRepository.upsert({ id: userId });

    if (sessionId) {
      const existing = this.repository.findById(sessionId);
      if (existing) {
        if (existing.user_id !== userId) {
          throw new Error("SESSION_FORBIDDEN");
        }

        return existing;
      }

      throw new Error("SESSION_NOT_FOUND");
    }

    return this.repository.create({
      user_id: userId,
      current_state: "idle",
      current_intent: null,
    });
  }

  getSessionForUser(userId: string, sessionId: string) {
    return this.repository.findByIdAndUserId(sessionId, userId);
  }

  listSessionsForUser(userId: string) {
    return this.repository.listByUserId(userId);
  }

  createSession(userId: string, title?: string | null) {
    this.userRepository.upsert({ id: userId });

    return this.repository.create({
      user_id: userId,
      title: title ?? null,
      current_state: "idle",
      current_intent: null,
    });
  }

  updateSession(sessionId: string, patch: SessionUpdateInput) {
    return this.repository.updateSession(sessionId, {
      title: patch.title,
      current_intent: patch.intent ?? undefined,
      current_state: patch.status ?? undefined,
      last_user_message: patch.user_message ?? undefined,
      last_agent_response: patch.answer ?? undefined,
    });
  }

  async deleteSessionForUser(userId: string, sessionId: string) {
    const session = this.getSessionForUser(userId, sessionId);
    if (!session) {
      return false;
    }

    await this.clearLongTermMemory(sessionId);
    this.repository.deleteById(sessionId);
    return true;
  }

  upsertUserIdentity(userId: string, input: { nickname?: string | null }) {
    return this.userRepository.upsert({
      id: userId,
      nickname: input.nickname,
    });
  }

  createAnonymousSessionId() {
    return createId("session");
  }
}
