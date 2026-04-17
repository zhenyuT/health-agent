import { strict as assert } from "node:assert";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const runtimeRoot = join(tmpdir(), "health-agent-agent-regression-runtime");
const dbPath = join(runtimeRoot, "sqlite", "health-agent.sqlite");

rmSync(runtimeRoot, { recursive: true, force: true });
process.env.HEALTH_AGENT_HOME = runtimeRoot;
process.env.HEALTH_AGENT_DB_PATH = dbPath;
process.env.OPENAI_API_KEY = "agent-regression-key";
process.env.OPENAI_BASE_URL = "https://yz-api-xai.yingzi.com";

type RequestPayload = {
  input?: unknown[];
};

function jsonResponse(body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function extractMessages(payload: RequestPayload) {
  return (payload.input ?? [])
    .filter(
      (item): item is { role: string; content: Array<{ type: string; text: string }> } =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as { role?: unknown }).role === "user" || (item as { role?: unknown }).role === "assistant") &&
        Array.isArray((item as { content?: unknown }).content),
    )
    .map((message) => ({
      role: message.role,
      content:
        message.content.find((item) => item.type === "input_text" || item.type === "output_text")?.text ?? "",
    }));
}

function hasFunctionCallOutput(payload: RequestPayload) {
  return (
    payload.input?.some(
      (item) =>
        Boolean(item) &&
        typeof item === "object" &&
        (item as { type?: unknown }).type === "function_call_output",
    ) ?? false
  );
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (!url.startsWith("https://yz-api-xai.yingzi.com/v1/responses")) {
    return originalFetch(input, init);
  }

  const requestBody = JSON.parse(String(init?.body ?? "{}")) as RequestPayload;
  const messages = extractMessages(requestBody);
  const userMessage = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";

  if (userMessage === "给我做一周计划" && !hasFunctionCallOutput(requestBody)) {
    return jsonResponse({
      id: "resp_weekly_plan_tool",
      output: [
        {
          id: "fc_weekly_plan",
          type: "function_call",
          call_id: "call_weekly_plan",
          name: "generate_weekly_plan",
          arguments: JSON.stringify({ start_date: "2026-04-14" }),
        },
      ],
    });
  }

  if (userMessage === "给我做一周计划" && hasFunctionCallOutput(requestBody)) {
    const userMessages = messages.filter((message) => message.role === "user");
    assert.equal(userMessages.length, 1, "first turn should only include the current user request");

    return jsonResponse({
      id: "resp_weekly_plan_final",
      output_text: JSON.stringify({
        type: "final",
        intent: "meal_plan_generation",
        status: "success",
        answer: "周计划已生成。",
        data: {},
        memory_suggestions: [],
      }),
      output: [],
    });
  }

  if (userMessage === "帮我再总结一下刚才那周计划") {
    const userMessages = messages.filter((message) => message.role === "user").map((message) => message.content);
    assert.deepEqual(
      userMessages,
      ["给我做一周计划", "帮我再总结一下刚才那周计划"],
      "second turn should include full session history",
    );

    return jsonResponse({
      id: "resp_summary_final",
      output_text: JSON.stringify({
        type: "final",
        intent: "meal_plan_generation",
        status: "success",
        answer: "我记得上一轮已经给你生成了一周计划；如果你要，我可以继续帮你概括重点。",
        data: {},
        memory_suggestions: [],
      }),
      output: [],
    });
  }

  throw new Error(`Unhandled mock response for user_message=${userMessage}`);
};

async function main() {
  const { runAgentWorkflow } = await import("@/lib/agent/run-agent");
  const { getDatabase } = await import("@/lib/data/db/client");
  const { AgentMessageRepository } = await import("@/lib/data/repositories/agent-message-repository");

  const firstTurn = await runAgentWorkflow({
    user_id: "agent_regression_user",
    message: "给我做一周计划",
  });

  assert.equal(firstTurn.response.intent, "meal_plan_generation");
  assert.equal(firstTurn.response.status, "success");
  assert.equal(firstTurn.response.answer, "周计划已生成。");

  const messageRepository = new AgentMessageRepository(getDatabase());
  messageRepository.create({
    session_id: firstTurn.session_id,
    user_id: "agent_regression_user",
    role: "user",
    content: "给我做一周计划",
  });
  messageRepository.create({
    session_id: firstTurn.session_id,
    user_id: "agent_regression_user",
    role: "assistant",
    content: firstTurn.response.answer,
    meta: {
      status: firstTurn.response.status,
      data: firstTurn.response.data,
    },
  });

  const secondTurn = await runAgentWorkflow({
    user_id: "agent_regression_user",
    session_id: firstTurn.session_id,
    message: "帮我再总结一下刚才那周计划",
  });

  assert.equal(secondTurn.response.status, "success");
  assert.ok(
    Object.keys(secondTurn.long_term_memory).every(
      (key) => key === "user_identity" || key === "strategy_preferences",
    ),
    "long-term memory should only expose long-lived user memory",
  );

  console.log(
    JSON.stringify(
      {
        weekly_plan: {
          session_id: firstTurn.session_id,
          answer: firstTurn.response.answer,
        },
        follow_up: {
          answer: secondTurn.response.answer,
        },
      },
      null,
      2,
    ),
  );
}

void main();
