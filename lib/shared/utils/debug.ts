const ENABLED_VALUES = new Set(["1", "true", "yes", "on", "debug"]);

export function isDebugEnabled() {
  const rawValue = process.env.HEALTH_AGENT_DEBUG?.trim().toLowerCase();
  return rawValue ? ENABLED_VALUES.has(rawValue) : false;
}

function stringifyPayload(payload: unknown) {
  try {
    return JSON.stringify(payload, null, 2);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return `[unserializable payload: ${message}]`;
  }
}

export function debugLog(label: string, payload: unknown) {
  if (!isDebugEnabled()) {
    return;
  }

  console.log(`[health-agent:debug] ${label}\n${stringifyPayload(payload)}`);
}
