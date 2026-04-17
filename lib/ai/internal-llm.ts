import type { ResponseToolDefinition } from "@/lib/ai/openai-client";

export type InternalLlmMessage = {
  role: "developer" | "user" | "assistant";
  content: string;
};

export type ResponsesTextContent = {
  type: "input_text";
  text: string;
};

export type ResponsesOutputTextContent = {
  type: "output_text";
  text: string;
};

export type ResponsesMessageItem = {
  role: "developer" | "user" | "assistant";
  content: Array<ResponsesTextContent | ResponsesOutputTextContent>;
};

export type ResponsesLoopItem =
  | {
      id?: string;
      type?: string;
      call_id?: string;
      name?: string;
      arguments?: string;
      content?: Array<{ type?: string; text?: string }>;
    }
  | {
      type: "function_call_output";
      call_id: string;
      output: string;
    };

export type InternalLlmRequest = {
  instructions: string;
  context?: Record<string, unknown>;
  messages: InternalLlmMessage[];
  tools?: ResponseToolDefinition[];
  loop_items?: ResponsesLoopItem[];
};
