import { FileLongTermMemoryStore } from "@/lib/memory/long-term/file-long-term-memory-store";

export class CheckpointService {
  private readonly longTermMemoryStore = new FileLongTermMemoryStore();

  async save(sessionId: string, payload: unknown) {
    await this.longTermMemoryStore.set(sessionId, "checkpoint", payload);
  }

  async load<T>(sessionId: string) {
    const record = await this.longTermMemoryStore.get<T>(sessionId, "checkpoint");
    return record?.value ?? null;
  }
}
