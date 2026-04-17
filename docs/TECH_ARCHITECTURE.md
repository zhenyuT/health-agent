# Food Health Agent Technical Architecture

## 1. Current v1 Stack

Frontend:

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS

Backend:

- Next.js Route Handlers
- Local server runtime inside the same app

Data:

- SQLite
- Local file storage for long-term memory cache
- Unified runtime root at `~/.health-agent/`

AI:

- OpenAI-compatible Responses API
- Native function calling
- Model-driven multi-step agent loop

## 2. Runtime Model

The current chat system uses a `model-driven agent loop`, not a graph-based orchestrator.

The runtime shape is:

`Client -> Agent Message API -> Agent Loop -> Tool Calls -> Final Response`

The loop is responsible for:

- loading session context
- sending conversation history and limited long-term memory to the model
- exposing tools as native function definitions
- executing tool calls requested by the model
- feeding tool results back into the model
- returning a final structured response

## 3. Context Strategy

Current design principle:

- use `conversation_history` as the primary source of semantic understanding
- use `long_term_memory` only as a small set of explicit, confirmed, long-lived user facts
- if old conversation history conflicts with long-term memory, long-term memory wins
- if the current user message requests a change, treat it as an update request until the system confirms and persists it

Current long-term memory is intentionally minimal:

- `user_identity`
- `strategy_preferences`

These are not history summaries. They only hold explicit long-lived user memory.

## 4. Tooling Model

Tools are exposed to the model through native function calling.

Current tool families:

- profile
- meal analysis
- meal logging
- summaries and reviews
- plan generation and adjustment

Design rule:

- the model decides `whether` to use a tool
- application code decides `how` to execute the tool safely

Tool definitions must provide:

- name
- description
- input schema
- async invoke function

## 5. Response Strategy

The model is responsible for:

- deciding whether to continue looping or finish
- generating the final answer
- optionally asking for more information

Application code is responsible for:

- executing tools
- persisting session state
- persisting explicit long-lived user memory
- emitting trace/debug events
- packaging structured response data for the API

Current implementation still returns `data` mostly as raw structured payload.
The next architecture step is to formalize a UI card contract.

## 6. Debug Architecture

When `HEALTH_AGENT_DEBUG=1`:

- server logs outbound model requests
- the agent loop records structured trace events
- the `/api/agent/message` SSE stream emits trace events
- the chat page renders a per-message debug trace panel

Typical trace event types:

- `load_context`
- `model_request`
- `model_response`
- `tool_call_started`
- `tool_call_completed`
- `tool_call_failed`
- `loop_completed`
- `loop_error`

## 7. Storage Model

Runtime files live under `~/.health-agent/`:

- SQLite database
- session cache
- long-term memory cache
- future config files

Repository code remains under `lib/data/`.
Runtime data does not live inside the repo.

## 8. Suggested Project Structure

```text
app/
  api/
    agent/
    auth/
    meal/
    plan/
    profile/
    report/
  chat/
  login/
  plan/
  profile/
  report/

components/
  auth/
  chat/
  plan/
  profile/
  report/
  shared/

lib/
  agent/
    run-agent.ts
    trace.ts
    types.ts
    session/
  ai/
    openai-client.ts
  tools/
    registry/
  rules/
  memory/
  data/
  nutrition/
  shared/
```

## 9. Current Risks

### Tool-call correctness

Risk:

- the model may request an invalid tool sequence or incomplete arguments

Mitigation:

- explicit tool schemas
- execution-time validation and normalization
- loop trace for inspection

### Memory over-design

Risk:

- adding too many custom long-term memory fields can distort model understanding

Mitigation:

- keep long-term memory minimal and explicit
- prefer raw conversation history
- only persist explicit user memory that has been confirmed

### UI contract instability

Risk:

- frontend still relies partly on generic JSON display

Mitigation:

- introduce typed UI cards as the next step

## 10. Current Conclusion

The architecture has moved from `workflow-first orchestration` to `model-first runtime`.

That means:

- fewer code-level decisions
- more model-led tool selection
- more transparent debugging through loop traces
- simpler mental model for future iteration
