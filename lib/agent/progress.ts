import { AsyncLocalStorage } from "node:async_hooks";

export type AgentProgressEvent =
  | {
      type: "status";
      stage:
        | "load_context"
        | "plan_next_step"
        | "check_required_info"
        | "run_tools"
        | "evaluate_rules"
        | "format_response"
        | "write_memory"
        | "finalize";
      message: string;
      detail?: Record<string, unknown>;
    }
  | {
      type: "tool";
      tool_name: string;
      status: "started" | "completed" | "failed";
      detail?: Record<string, unknown>;
    }
  | {
      type: "answer_delta";
      delta: string;
    }
  | {
      type: "answer_done";
      answer: string;
    };

type ProgressReporter = (event: AgentProgressEvent) => void;

const progressStorage = new AsyncLocalStorage<ProgressReporter>();

export async function withAgentProgress<T>(reporter: ProgressReporter, task: () => Promise<T>) {
  return await progressStorage.run(reporter, task);
}

export function emitAgentProgress(event: AgentProgressEvent) {
  const reporter = progressStorage.getStore();
  reporter?.(event);
}
