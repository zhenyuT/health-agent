import type { LongTermMemoryRecord } from "@/lib/shared/types/repository";

export interface LongTermMemoryStore {
  get<T>(sessionId: string, key: string): Promise<LongTermMemoryRecord<T> | null>;
  set<T>(
    sessionId: string,
    key: string,
    value: T,
    expiresAt?: string | null,
  ): Promise<LongTermMemoryRecord<T>>;
  delete(sessionId: string, key: string): Promise<void>;
  clearSession(sessionId: string): Promise<void>;
  list(sessionId: string): Promise<Array<LongTermMemoryRecord>>;
}
