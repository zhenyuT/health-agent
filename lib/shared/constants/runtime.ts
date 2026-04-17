import { homedir } from "node:os";
import { join } from "node:path";

export const HEALTH_AGENT_HOME =
  process.env.HEALTH_AGENT_HOME ?? join(homedir(), ".health-agent");

export const RUNTIME_ROOT = HEALTH_AGENT_HOME;
export const SQLITE_DIR = join(RUNTIME_ROOT, "sqlite");
export const SQLITE_DB_PATH =
  process.env.HEALTH_AGENT_DB_PATH ?? join(SQLITE_DIR, "health-agent.sqlite");
export const SESSION_CACHE_DIR = join(RUNTIME_ROOT, "session-cache");
export const LONG_TERM_MEMORY_DIR = join(RUNTIME_ROOT, "long-term-memory");
export const CONFIG_DIR = join(RUNTIME_ROOT, "config");
