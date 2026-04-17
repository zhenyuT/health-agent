import { createId } from "@/lib/data/repositories/helpers";

export type AgentTraceEventType =
  | "load_context"
  | "model_request"
  | "model_response"
  | "tool_call_started"
  | "tool_call_completed"
  | "tool_call_failed"
  | "loop_completed"
  | "loop_error";

export interface AgentTraceEvent {
  id: string;
  timestamp: string;
  iteration: number;
  type: AgentTraceEventType;
  payload: Record<string, unknown>;
}

export function createTraceEvent(input: {
  iteration: number;
  type: AgentTraceEventType;
  payload: Record<string, unknown>;
}): AgentTraceEvent {
  return {
    id: createId("trace"),
    timestamp: new Date().toISOString(),
    iteration: input.iteration,
    type: input.type,
    payload: input.payload,
  };
}
