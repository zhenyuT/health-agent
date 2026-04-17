import { debugLog } from "@/lib/shared/utils/debug";
import type {
  InternalLlmRequest,
  ResponsesLoopItem,
  ResponsesMessageItem,
} from "@/lib/ai/internal-llm";

export type ResponseToolDefinition = {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict?: boolean;
};

export type OpenAIResponsesOutput = {
  id?: string;
  status?: string;
  output_text?: string;
  output?: Array<{
    id?: string;
    type?: string;
    call_id?: string;
    name?: string;
    arguments?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  error?: {
    message?: string;
  } | null;
};

export type OpenAIResponsesRequestBody = {
  model: string;
  reasoning: { effort: "low" };
  parallel_tool_calls: false;
  tool_choice: "auto";
  instructions: string;
  tools?: ResponseToolDefinition[];
  input: Array<ResponsesMessageItem | ResponsesLoopItem>;
};

function buildContextText(context: Record<string, unknown>) {
  const sections: string[] = ["Runtime Context"];

  if ("profile" in context) {
    sections.push(`Profile:\n${JSON.stringify(context.profile, null, 2)}`);
  }

  if ("long_term_memory" in context && context.long_term_memory) {
    sections.push(`Long-Term Memory:\n${JSON.stringify(context.long_term_memory, null, 2)}`);
  }

  if ("recent_behavior_summary" in context && context.recent_behavior_summary) {
    sections.push(
      `Recent Behavior Summary:\n${JSON.stringify(context.recent_behavior_summary, null, 2)}`,
    );
  }

  const extraContext = Object.fromEntries(
    Object.entries(context).filter(
      ([key]) => key !== "profile" && key !== "long_term_memory" && key !== "recent_behavior_summary",
    ),
  );
  if (Object.keys(extraContext).length > 0) {
    sections.push(`Additional Context:\n${JSON.stringify(extraContext, null, 2)}`);
  }

  return sections.join("\n\n");
}

function compileInternalRequestToResponsesInput(input: InternalLlmRequest) {
  const compiled: Array<ResponsesMessageItem | ResponsesLoopItem> = [];

  if (input.context && Object.keys(input.context).length > 0) {
    compiled.push({
      role: "developer",
      content: [
        {
          type: "input_text",
          text: buildContextText(input.context),
        },
      ],
    });
  }

  compiled.push(
    ...input.messages.map<ResponsesMessageItem>((message) => ({
      role: message.role,
      content: [
        {
          type: message.role === "assistant" ? "output_text" : "input_text",
          text: message.content,
        },
      ],
    })),
  );

  if (input.loop_items && input.loop_items.length > 0) {
    compiled.push(...input.loop_items);
  }

  return compiled;
}

const DEFAULT_OPENAI_BASE_URL = "https://yz-api-xai.yingzi.com";

function getOpenAIConfig() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("缺少 OPENAI_API_KEY，LLM 调用无法执行。");
  }

  const baseUrl = (process.env.OPENAI_BASE_URL ?? DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, "");

  return {
    apiKey,
    baseUrl,
    model: process.env.OPENAI_MODEL ?? "gpt-5-mini",
  };
}

export function buildResponsesRequestBody(
  input: InternalLlmRequest,
  options?: { model?: string },
): OpenAIResponsesRequestBody {
  const compiledInput = compileInternalRequestToResponsesInput(input);

  return {
    model: options?.model ?? getOpenAIConfig().model,
    reasoning: { effort: "low" },
    parallel_tool_calls: false,
    tool_choice: "auto",
    instructions: input.instructions,
    ...(input.tools ? { tools: input.tools } : {}),
    input: compiledInput,
  };
}

export async function requestModelResponse(input: InternalLlmRequest) {
  const { apiKey, baseUrl, model } = getOpenAIConfig();
  const requestBody = buildResponsesRequestBody(input, { model });

  debugLog("openai response request", {
    endpoint: `${baseUrl}/v1/responses`,
    body: requestBody,
  });

  const response = await fetch(`${baseUrl}/v1/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM 调用失败，status=${response.status}, body=${errorText}`);
  }

  const payload = (await response.json()) as OpenAIResponsesOutput;
  if (payload.error?.message) {
    throw new Error(`LLM 返回错误: ${payload.error.message}`);
  }

  return payload;
}
