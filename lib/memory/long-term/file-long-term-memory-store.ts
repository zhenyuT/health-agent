import { readdir, rm, unlink } from "node:fs/promises";
import { join } from "node:path";

import { now } from "@/lib/data/repositories/helpers";
import { ensureRuntimeDirectories, readJsonFile, writeJsonFile } from "@/lib/data/files/file-store";
import type { LongTermMemoryStore } from "@/lib/memory/long-term/long-term-memory-store";
import { LONG_TERM_MEMORY_DIR } from "@/lib/shared/constants/runtime";
import type { LongTermMemoryRecord } from "@/lib/shared/types/repository";

type LongTermMemoryPayload = LongTermMemoryRecord;

function buildSessionDirectory(sessionId: string) {
  return join(LONG_TERM_MEMORY_DIR, sessionId);
}

function buildMemoryFilePath(sessionId: string, key: string) {
  return join(buildSessionDirectory(sessionId), `${key}.json`);
}

export class FileLongTermMemoryStore implements LongTermMemoryStore {
  async get<T>(sessionId: string, key: string) {
    await ensureRuntimeDirectories();
    const record = await readJsonFile<LongTermMemoryPayload>(buildMemoryFilePath(sessionId, key));

    if (!record) {
      return null;
    }

    if (record.expires_at && new Date(record.expires_at).getTime() <= Date.now()) {
      await this.delete(sessionId, key);
      return null;
    }

    return record as LongTermMemoryRecord<T>;
  }

  async set<T>(sessionId: string, key: string, value: T, expiresAt?: string | null) {
    await ensureRuntimeDirectories();

    const record: LongTermMemoryRecord<T> = {
      key,
      session_id: sessionId,
      value,
      updated_at: now(),
      expires_at: expiresAt ?? null,
    };

    await writeJsonFile(buildMemoryFilePath(sessionId, key), record);
    return record;
  }

  async delete(sessionId: string, key: string) {
    try {
      await unlink(buildMemoryFilePath(sessionId, key));
    } catch {}
  }

  async clearSession(sessionId: string) {
    try {
      await rm(buildSessionDirectory(sessionId), { recursive: true, force: true });
    } catch {}
  }

  async list(sessionId: string) {
    await ensureRuntimeDirectories();
    const directoryPath = buildSessionDirectory(sessionId);

    try {
      const filenames = await readdir(directoryPath);
      const records = await Promise.all(
        filenames
          .filter((name) => name.endsWith(".json"))
          .map((name) => readJsonFile<LongTermMemoryPayload>(join(directoryPath, name))),
      );

      return records.filter((item): item is LongTermMemoryRecord => Boolean(item));
    } catch {
      return [];
    }
  }
}
