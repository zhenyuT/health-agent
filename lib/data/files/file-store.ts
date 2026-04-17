import { mkdirSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import {
  CONFIG_DIR,
  LONG_TERM_MEMORY_DIR,
  SESSION_CACHE_DIR,
  SQLITE_DIR,
} from "@/lib/shared/constants/runtime";

const runtimeDirectories = [
  { label: "SQLite", value: SQLITE_DIR },
  { label: "Session Cache", value: SESSION_CACHE_DIR },
  { label: "Long-Term Memory", value: LONG_TERM_MEMORY_DIR },
  { label: "Config", value: CONFIG_DIR },
];

let runtimePrepared = false;
let runtimePreparationPromise: Promise<void> | null = null;

export async function ensureRuntimeDirectories() {
  if (runtimePrepared) {
    return;
  }

  if (!runtimePreparationPromise) {
    runtimePreparationPromise = (async () => {
      try {
        await Promise.all(
          runtimeDirectories.map((directory) => mkdir(directory.value, { recursive: true })),
        );
        runtimePrepared = true;
      } finally {
        runtimePreparationPromise = null;
      }
    })();
  }

  await runtimePreparationPromise;
}

export function getRuntimeDirectorySummary() {
  return runtimeDirectories;
}

export function prepareRuntimeStorageSync() {
  if (runtimePrepared) {
    return;
  }

  runtimeDirectories.forEach((directory) => {
    mkdirSync(directory.value, { recursive: true });
  });
  runtimePrepared = true;
}

export async function writeJsonFile<T>(filePath: string, payload: T) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
}

export async function readJsonFile<T>(filePath: string) {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}
