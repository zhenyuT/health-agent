import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dbPath = join(tmpdir(), "health-agent-repo-smoke.sqlite");
rmSync(dbPath, { force: true });
process.env.HEALTH_AGENT_DB_PATH = dbPath;

async function main() {
  const { runRepositorySmokeDemo } = await import("@/lib/data/repositories/demo");
  const { FileLongTermMemoryStore } = await import(
    "@/lib/memory/long-term/file-long-term-memory-store"
  );
  const repositoryResult = runRepositorySmokeDemo();

  const longTermMemoryStore = new FileLongTermMemoryStore();
  await longTermMemoryStore.set("demo_session", "latest_analysis", {
    meal_log_id: repositoryResult.meal_log?.id ?? null,
    confidence: "medium",
  });

  const longTermMemory = await longTermMemoryStore.get("demo_session", "latest_analysis");

  console.log(
    JSON.stringify(
      {
        repository: repositoryResult,
        long_term_memory: longTermMemory,
      },
      null,
      2,
    ),
  );
}

void main();
