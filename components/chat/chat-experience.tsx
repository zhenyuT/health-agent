"use client";

import { useEffect, useState, useTransition } from "react";
import type { PendingConfirmation } from "@/lib/shared/types/confirmation";

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "可以直接输入一餐、让系统记录饮食、生成今日总结，或让它给你做明日计划。",
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  meta?: Record<string, unknown>;
  statusLines?: string[];
  debugTrace?: DebugTraceEvent[];
  memorySuggestions?: Array<{
    key: "user_identity" | "strategy_preferences";
    value: Record<string, unknown>;
    label: string;
  }>;
  pendingConfirmations?: PendingConfirmation[];
};

type DebugTraceEvent = {
  id: string;
  timestamp: string;
  iteration: number;
  type: string;
  payload: Record<string, unknown>;
};

type SessionItem = {
  id: string;
  title?: string | null;
  last_user_message?: string | null;
  last_agent_response?: string | null;
  updated_at: string;
};

type MemoryChip = {
  label: string;
  memoryKey: "user_identity" | "strategy_preferences";
  field: string;
};

type ChatExperienceProps = {
  currentUser: {
    id: string;
    username: string;
    nickname?: string | null;
  };
};

function isPendingConfirmation(value: unknown): value is PendingConfirmation {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    (value as { kind?: unknown }).kind === "profile_update" &&
    ((value as { domain?: unknown }).domain === "user_identity" ||
      (value as { domain?: unknown }).domain === "health_profile" ||
      (value as { domain?: unknown }).domain === "strategy_preferences") &&
    typeof (value as { id?: unknown }).id === "string" &&
    typeof (value as { title?: unknown }).title === "string" &&
    typeof (value as { message?: unknown }).message === "string" &&
    Array.isArray((value as { affected_fields?: unknown }).affected_fields) &&
    typeof (value as { patch?: unknown }).patch === "object" &&
    (value as { patch?: unknown }).patch !== null &&
    !Array.isArray((value as { patch?: unknown }).patch) &&
    (value as { status?: unknown }).status === "pending"
  );
}

function buildPendingConfirmations(
  payload: Record<string, unknown>,
): NonNullable<ChatMessage["pendingConfirmations"]> {
  const confirmations = Array.isArray(payload.pending_confirmations)
    ? payload.pending_confirmations
    : [];

  return confirmations.filter(isPendingConfirmation);
}

export function ChatExperience({ currentUser }: ChatExperienceProps) {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("午餐吃了麻辣烫、牛肉、青菜、粉丝，还有一杯可乐");
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [memorySnapshot, setMemorySnapshot] = useState<Record<string, unknown>>({});
  const [activeTraceMessage, setActiveTraceMessage] = useState<ChatMessage | null>(null);
  const [expandedTraceEvents, setExpandedTraceEvents] = useState<Record<string, boolean>>({});
  const [copiedTraceEventId, setCopiedTraceEventId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentSessionStorageKey = `health-agent.chat.current-session:${currentUser.id}`;

  async function refreshMemorySnapshot(targetSessionId?: string) {
    const query = targetSessionId ? `?session_id=${encodeURIComponent(targetSessionId)}` : "";
    const response = await fetch(`/api/agent/memory${query}`, { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const payload = (await response.json()) as {
      data?: { memory_snapshot?: Record<string, unknown> };
    };
    setMemorySnapshot(
      payload.data?.memory_snapshot && typeof payload.data.memory_snapshot === "object"
        ? payload.data.memory_snapshot
        : {},
    );
  }

  useEffect(() => {
    let isCancelled = false;

    async function loadMemorySnapshot() {
      try {
        await refreshMemorySnapshot(sessionId);
      } catch {
        // Keep empty-state content when memory restore fails.
      }

      if (isCancelled) {
        return;
      }
    }

    void loadMemorySnapshot();

    return () => {
      isCancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    let isCancelled = false;

    async function bootstrapSessions() {
      try {
        const response = await fetch("/api/agent/sessions", { cache: "no-store" });
        const payload = (await response.json()) as {
          data?: { sessions?: SessionItem[] };
        };
        const fetchedSessions = Array.isArray(payload.data?.sessions) ? payload.data.sessions : [];

        let nextSessions = fetchedSessions;
        if (fetchedSessions.length === 0) {
          const created = await createSessionRequest();
          nextSessions = created ? [created] : [];
        }

        if (isCancelled) {
          return;
        }

        setSessions(nextSessions);

        const storedSessionId = window.localStorage.getItem(currentSessionStorageKey);
        const selectedSessionId =
          (storedSessionId && nextSessions.some((session) => session.id === storedSessionId)
            ? storedSessionId
            : nextSessions[0]?.id) ?? undefined;

        setSessionId(selectedSessionId);
      } catch {
        if (!isCancelled) {
          setSessions([]);
          setSessionId(undefined);
        }
      }
    }

    void bootstrapSessions();

    return () => {
      isCancelled = true;
    };
  }, [currentSessionStorageKey]);

  useEffect(() => {
    if (!sessionId) {
      window.localStorage.removeItem(currentSessionStorageKey);
      setMessages([WELCOME_MESSAGE]);
      setMemorySnapshot({});
      return;
    }

    window.localStorage.setItem(currentSessionStorageKey, sessionId);

    let isCancelled = false;

    async function loadMessages() {
      await refreshMemorySnapshot(sessionId);
      const response = await fetch(`/api/agent/sessions/${sessionId}/messages`, {
        cache: "no-store",
      });

      if (!response.ok) {
        if (!isCancelled) {
          setMessages([WELCOME_MESSAGE]);
        }
        return;
      }

      const payload = (await response.json()) as {
        data?: {
          messages?: Array<{
            id: string;
            role: "user" | "assistant" | "system" | "event";
            content: string;
            meta?: Record<string, unknown>;
          }>;
        };
      };

      const hydratedMessages =
        payload.data?.messages
          ?.filter((item) => item.role === "user" || item.role === "assistant")
          .map<ChatMessage>((item) => ({
            id: item.id,
            role: item.role as "user" | "assistant",
            text: item.content,
            meta: item.meta,
            debugTrace: normalizeTraceEvents(item.meta?.trace),
            pendingConfirmations:
              item.meta && typeof item.meta === "object"
                ? buildPendingConfirmations(item.meta)
                : [],
          })) ?? [];

      if (!isCancelled) {
        setMessages(hydratedMessages.length > 0 ? hydratedMessages : [WELCOME_MESSAGE]);
      }
    }

    void loadMessages();

    return () => {
      isCancelled = true;
    };
  }, [sessionId, currentSessionStorageKey]);

  useEffect(() => {
    if (!activeTraceMessage) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveTraceMessage(null);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeTraceMessage]);

  function hasDisplayableData(data: Record<string, unknown> | undefined) {
    return !!data && Object.keys(data).length > 0;
  }

  function normalizeTraceEvents(value: unknown): DebugTraceEvent[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter(
      (item): item is DebugTraceEvent =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as { id?: unknown }).id === "string" &&
        typeof (item as { timestamp?: unknown }).timestamp === "string" &&
        typeof (item as { iteration?: unknown }).iteration === "number" &&
        typeof (item as { type?: unknown }).type === "string" &&
        Boolean((item as { payload?: unknown }).payload) &&
        typeof (item as { payload?: unknown }).payload === "object",
    );
  }

  function appendStatusLine(messageId: string, line: string) {
    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? {
              ...message,
              statusLines: [...new Set([...(message.statusLines ?? []), line])].slice(-4),
            }
          : message,
      ),
    );
  }

  function appendDebugTrace(messageId: string, event: DebugTraceEvent) {
    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? {
              ...message,
              debugTrace: [...(message.debugTrace ?? []), event],
            }
          : message,
      ),
    );
  }

  function openDebugTrace(message: ChatMessage) {
    const debugTrace = message.debugTrace ?? [];
    setActiveTraceMessage(message);
    setExpandedTraceEvents(
      Object.fromEntries(debugTrace.map((event, index) => [event.id, index < 2])),
    );
    setCopiedTraceEventId(null);
  }

  function closeDebugTrace() {
    setActiveTraceMessage(null);
    setCopiedTraceEventId(null);
  }

  function toggleTraceEvent(eventId: string) {
    setExpandedTraceEvents((current) => ({
      ...current,
      [eventId]: !current[eventId],
    }));
  }

  function setAllTraceEventsExpanded(expanded: boolean) {
    const debugTrace = activeTraceMessage?.debugTrace ?? [];
    setExpandedTraceEvents(Object.fromEntries(debugTrace.map((event) => [event.id, expanded])));
  }

  async function copyTracePayload(eventId: string, payload: Record<string, unknown>) {
    const text = JSON.stringify(payload, null, 2);

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "true");
        textarea.style.position = "absolute";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopiedTraceEventId(eventId);
      window.setTimeout(() => {
        setCopiedTraceEventId((current) => (current === eventId ? null : current));
      }, 1600);
    } catch {
      setCopiedTraceEventId(null);
    }
  }

  function updateAssistantDraft(messageId: string, patch: Partial<ChatMessage>) {
    setMessages((current) =>
      current.map((message) => (message.id === messageId ? { ...message, ...patch } : message)),
    );
  }

  function appendAssistantDelta(messageId: string, delta: string) {
    if (!delta) return;

    setMessages((current) =>
      current.map((message) =>
        message.id === messageId ? { ...message, text: `${message.text}${delta}` } : message,
      ),
    );
  }

  function buildMemoryChips(memory: Record<string, unknown>) {
    const chips: MemoryChip[] = [];
    const identity =
      memory.user_identity && typeof memory.user_identity === "object"
        ? (memory.user_identity as Record<string, unknown>)
        : null;
    const prefs =
      memory.strategy_preferences && typeof memory.strategy_preferences === "object"
        ? (memory.strategy_preferences as Record<string, unknown>)
        : null;

    if (typeof identity?.nickname === "string" && identity.nickname) {
      chips.push({
        label: `称呼：${identity.nickname}`,
        memoryKey: "user_identity",
        field: "nickname",
      });
    }
    if (prefs?.prefers_short_answers === true) {
      chips.push({
        label: "回复简短",
        memoryKey: "strategy_preferences",
        field: "prefers_short_answers",
      });
    }
    if (prefs?.prefers_simple_meals === true) {
      chips.push({
        label: "偏好简单餐",
        memoryKey: "strategy_preferences",
        field: "prefers_simple_meals",
      });
    }
    if (prefs?.budget_sensitive === true) {
      chips.push({
        label: "在意预算",
        memoryKey: "strategy_preferences",
        field: "budget_sensitive",
      });
    }
    if (prefs?.prefers_takeout_solutions === true) {
      chips.push({
        label: "优先外卖方案",
        memoryKey: "strategy_preferences",
        field: "prefers_takeout_solutions",
      });
    }
    if (prefs?.dislikes_strict_control === true) {
      chips.push({
        label: "不喜欢太严格",
        memoryKey: "strategy_preferences",
        field: "dislikes_strict_control",
      });
    }
    if (typeof prefs?.preferred_meal_style === "string" && prefs.preferred_meal_style) {
      chips.push({
        label: `餐风格：${prefs.preferred_meal_style}`,
        memoryKey: "strategy_preferences",
        field: "preferred_meal_style",
      });
    }

    return chips;
  }

  function buildMemorySuggestions(
    payload: Record<string, unknown>,
  ): NonNullable<ChatMessage["memorySuggestions"]> {
    const suggestions = Array.isArray(payload.memory_suggestions)
      ? payload.memory_suggestions
      : [];

    const result: NonNullable<ChatMessage["memorySuggestions"]> = [];
    for (const item of suggestions) {
      if (!item || typeof item !== "object") continue;
      const key = (item as { key?: unknown }).key;
      const value = (item as { value?: unknown }).value;

      if (key !== "strategy_preferences" || !value || typeof value !== "object") {
        continue;
      }

      if (key === "strategy_preferences") {
        const labels: string[] = [];
        const record = value as Record<string, unknown>;
        if (record.prefers_short_answers === true) labels.push("以后回答更简短");
        if (record.prefers_simple_meals === true) labels.push("以后优先简单好做的方案");
        if (record.budget_sensitive === true) labels.push("以后更考虑预算");
        if (record.prefers_takeout_solutions === true) labels.push("以后优先给外卖方案");
        if (record.dislikes_strict_control === true) labels.push("以后不走太严格路线");
        if (typeof record.preferred_meal_style === "string" && record.preferred_meal_style) {
          labels.push(`以后偏向${record.preferred_meal_style}风格`);
        }

        if (labels.length > 0) {
          result.push({
            key,
            value: record,
            label: `记住偏好：${labels.join("、")}`,
          });
        }
      }
    }

    return result;
  }

  async function refreshSessions() {
    const response = await fetch("/api/agent/sessions", { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const payload = (await response.json()) as {
      data?: { sessions?: SessionItem[] };
    };

    setSessions(Array.isArray(payload.data?.sessions) ? payload.data.sessions : []);
  }

  async function createSessionRequest() {
    const response = await fetch("/api/agent/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: { session?: SessionItem };
    };

    return payload.data?.session ?? null;
  }

  async function createSessionAndSwitch() {
    const created = await createSessionRequest();
    if (!created) {
      return;
    }

    setSessions((current) => [created, ...current]);
    setSessionId(created.id);
    setMessages([WELCOME_MESSAGE]);
  }

  async function renameSession(session: SessionItem) {
    const nextTitle = window.prompt("输入新的会话名称", session.title || getSessionLabel(session));
    if (nextTitle === null) {
      return;
    }

    const response = await fetch(`/api/agent/sessions/${session.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: nextTitle }),
    });

    if (!response.ok) {
      return;
    }

    await refreshSessions();
  }

  async function deleteSession(session: SessionItem) {
    const shouldDelete = window.confirm(`删除会话“${getSessionLabel(session)}”？`);
    if (!shouldDelete) {
      return;
    }

    const response = await fetch(`/api/agent/sessions/${session.id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      return;
    }

    const nextSessions = sessions.filter((item) => item.id !== session.id);
    setSessions(nextSessions);

    if (session.id === sessionId) {
      const fallbackSessionId = nextSessions[0]?.id;
      setSessionId(fallbackSessionId);
      setMessages([WELCOME_MESSAGE]);
    }

    if (nextSessions.length === 0) {
      await createSessionAndSwitch();
      return;
    }

    await refreshSessions();
  }

  async function removeMemoryChip(chip: MemoryChip) {
    const response = await fetch("/api/agent/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        memory_key: chip.memoryKey,
        field: chip.field,
        action: "remove",
      }),
    });

    if (!response.ok) {
      return;
    }

    setMemorySnapshot((current) => {
      const next = { ...current };

      if (chip.memoryKey === "user_identity") {
        delete next.user_identity;
        return next;
      }

      const preferences =
        next.strategy_preferences &&
        typeof next.strategy_preferences === "object" &&
        !Array.isArray(next.strategy_preferences)
          ? { ...(next.strategy_preferences as Record<string, unknown>) }
          : {};

      if (chip.field === "preferred_meal_style") {
        delete preferences.preferred_meal_style;
      } else {
        preferences[chip.field] = false;
      }

      next.strategy_preferences = preferences;
      return next;
    });
  }

  async function respondToMemorySuggestion(
    messageId: string,
    suggestion: NonNullable<ChatMessage["memorySuggestions"]>[number],
    action: "confirm" | "reject",
  ) {
    const response = await fetch("/api/agent/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        memory_key: suggestion.key,
        action,
        value: suggestion.value,
      }),
    });

    if (!response.ok) return;

    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? {
              ...message,
              memorySuggestions: (message.memorySuggestions ?? []).filter(
                (item) => item.label !== suggestion.label,
              ),
            }
          : message,
      ),
    );

    if (action === "confirm") {
      setMemorySnapshot((current) => {
        if (suggestion.key === "user_identity") {
          return { ...current, user_identity: suggestion.value };
        }

        const currentPrefs =
          current.strategy_preferences &&
          typeof current.strategy_preferences === "object" &&
          !Array.isArray(current.strategy_preferences)
            ? (current.strategy_preferences as Record<string, unknown>)
            : {};

        return {
          ...current,
          strategy_preferences: {
            ...currentPrefs,
            ...suggestion.value,
          },
        };
      });
    }
  }

  async function respondToPendingConfirmation(
    messageId: string,
    confirmation: PendingConfirmation,
    action: "confirm" | "reject",
  ) {
    const response = await fetch("/api/agent/confirmations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        message_id: messageId,
        action,
        confirmation,
      }),
    });

    if (!response.ok) return;

    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? {
              ...message,
              pendingConfirmations: (message.pendingConfirmations ?? []).filter(
                (item) => item.id !== confirmation.id,
              ),
            }
          : message,
      ),
    );

    if (action === "confirm") {
      setMemorySnapshot((current) => {
        if (confirmation.domain === "user_identity") {
          return { ...current, user_identity: confirmation.patch };
        }

        if (confirmation.domain === "strategy_preferences") {
          const currentPrefs =
            current.strategy_preferences &&
            typeof current.strategy_preferences === "object" &&
            !Array.isArray(current.strategy_preferences)
              ? (current.strategy_preferences as Record<string, unknown>)
              : {};

          return {
            ...current,
            strategy_preferences: {
              ...currentPrefs,
              ...confirmation.patch,
            },
          };
        }

        return current;
      });
    }
  }

  async function sendMessage() {
    const message = input.trim();
    if (!message) return;

    let targetSessionId = sessionId;
    if (!targetSessionId) {
      const created = await createSessionRequest();
      if (!created) {
        return;
      }

      setSessions((current) => [created, ...current]);
      setSessionId(created.id);
      targetSessionId = created.id;
    }

    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `assistant-${Date.now()}`;

    setMessages((current) => [
      ...current.filter((item) => item.id !== WELCOME_MESSAGE.id),
      { id: userMessageId, role: "user", text: message },
      {
        id: assistantMessageId,
        role: "assistant",
        text: "",
        statusLines: ["正在开始处理"],
      },
    ]);
    setInput("");

    try {
      const response = await fetch("/api/agent/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: targetSessionId,
          message,
          stream: true,
        }),
      });
      if (!response.ok || !response.body) {
        throw new Error("请求失败");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";
      let eventName = "message";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const lines = chunk.split("\n");
          let dataLine = "";

          for (const line of lines) {
            if (line.startsWith("event:")) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              dataLine += line.slice(5).trim();
            }
          }

          if (!dataLine) continue;
          const payload = JSON.parse(dataLine) as Record<string, unknown>;

          if (eventName === "status") {
            const text =
              typeof payload.message === "string" ? payload.message : "正在处理中";
            appendStatusLine(assistantMessageId, text);
            continue;
          }

          if (eventName === "tool") {
            const toolName =
              typeof payload.tool_name === "string" ? payload.tool_name : "tool";
            const toolStatus =
              payload.status === "completed"
                ? "已完成"
                : payload.status === "failed"
                  ? "失败"
                  : "开始";
            appendStatusLine(assistantMessageId, `${toolName} ${toolStatus}`);
            continue;
          }

          if (eventName === "trace") {
            appendDebugTrace(assistantMessageId, payload as DebugTraceEvent);
            continue;
          }

          if (eventName === "answer_delta") {
            const delta = typeof payload.delta === "string" ? payload.delta : "";
            appendAssistantDelta(assistantMessageId, delta);
            continue;
          }

          if (eventName === "answer_done") {
            if (typeof payload.answer === "string" && payload.answer) {
              updateAssistantDraft(assistantMessageId, { text: payload.answer });
            }
            continue;
          }

          if (eventName === "result") {
            setSessionId(typeof payload.session_id === "string" ? payload.session_id : targetSessionId);
            const answer =
              typeof payload.answer === "string" && payload.answer
                ? payload.answer
                : "请求已完成，但没有返回可展示内容。";
            updateAssistantDraft(assistantMessageId, {
              text: answer,
              meta: payload,
              statusLines: [],
              debugTrace: normalizeTraceEvents(payload.trace),
              pendingConfirmations: buildPendingConfirmations(payload),
              memorySuggestions: buildMemorySuggestions(payload),
            });
            continue;
          }

          if (eventName === "error") {
            throw new Error(
              typeof payload.message === "string" ? payload.message : "请求失败，请稍后重试。",
            );
          }
        }
      }

      await refreshSessions();
      await refreshMemorySnapshot(targetSessionId);
    } catch (error) {
      updateAssistantDraft(assistantMessageId, {
        text: error instanceof Error ? error.message : "请求失败，请稍后重试。",
        statusLines: [],
      });
    }
  }

  function getSessionLabel(session: SessionItem) {
    return session.title || session.last_user_message || "新会话";
  }

  const memoryChips = buildMemoryChips(memorySnapshot);
  return (
    <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="grid gap-4">
        <div className="rounded-[28px] border border-[var(--border)] bg-white/85 p-5 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-neutral-500">
                会话
              </p>
              <p className="mt-1 text-sm text-neutral-700">
                当前用户：{currentUser.nickname || currentUser.username}
              </p>
            </div>

            <button
              type="button"
              onClick={() => startTransition(async () => createSessionAndSwitch())}
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              新建会话
            </button>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid gap-2 text-sm">
              <span className="text-neutral-600">切换会话</span>
              <select
                value={sessionId ?? ""}
                onChange={(event) => setSessionId(event.target.value || undefined)}
                className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-4 py-3 text-sm text-neutral-800"
              >
                {sessions.map((session, index) => (
                  <option key={session.id} value={session.id}>
                    {`${index + 1}. ${getSessionLabel(session)}`}
                  </option>
                ))}
              </select>
            </label>

            {sessionId ? (
              <div className="flex flex-wrap items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const current = sessions.find((item) => item.id === sessionId);
                    if (!current) return;
                    startTransition(async () => renameSession(current));
                  }}
                  className="rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm text-neutral-700"
                >
                  改名
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const current = sessions.find((item) => item.id === sessionId);
                    if (!current) return;
                    startTransition(async () => deleteSession(current));
                  }}
                  className="rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm text-neutral-700"
                >
                  删除
                </button>
              </div>
            ) : null}
          </div>

          {sessionId ? (
            <div className="mt-3 rounded-2xl bg-[#fff7ef] px-4 py-3 text-sm text-neutral-700">
              <span className="font-medium text-neutral-900">当前会话：</span>
              {getSessionLabel(sessions.find((item) => item.id === sessionId) ?? { id: "", updated_at: "" })}
            </div>
          ) : null}
        </div>

        <div className="rounded-[28px] border border-[var(--border)] bg-white/85 p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
          <div className="grid gap-4">
            {messages.map((message, index) => (
              (() => {
                const displayData =
                  message.meta?.data && typeof message.meta.data === "object"
                    ? (message.meta.data as Record<string, unknown>)
                    : undefined;

                return (
                  <div
                    key={`${message.id}-${index}`}
                    className={`rounded-[24px] px-4 py-4 text-sm leading-7 ${
                      message.role === "user"
                        ? "ml-10 bg-[var(--accent)] text-white"
                        : "mr-10 bg-[#fff7ef] text-neutral-800"
                    }`}
                  >
                    <p>{message.text}</p>
                    {message.statusLines && message.statusLines.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.statusLines.map((line) => (
                          <span
                            key={line}
                            className="rounded-full bg-black/5 px-3 py-1 text-[11px] text-neutral-600"
                          >
                            {line}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {message.debugTrace && message.debugTrace.length > 0 ? (
                      <div className="mt-3 rounded-2xl bg-black/5 p-3 text-xs text-neutral-700">
                        <button
                          type="button"
                          onClick={() => openDebugTrace(message)}
                          className="text-sm font-medium text-neutral-800 underline decoration-[rgba(0,0,0,0.18)] underline-offset-4"
                        >
                          Debug Trace ({message.debugTrace.length})
                        </button>
                      </div>
                    ) : null}
                    {hasDisplayableData(displayData) ? (
                      <pre className="mt-3 overflow-auto rounded-2xl bg-black/5 p-3 text-xs text-neutral-700">
                        {JSON.stringify(displayData, null, 2)}
                      </pre>
                    ) : null}
                    {message.pendingConfirmations && message.pendingConfirmations.length > 0 ? (
                      <div className="mt-3 grid gap-2">
                        {message.pendingConfirmations.map((confirmation) => (
                          <div key={confirmation.id} className="rounded-2xl bg-black/5 p-3">
                            <p className="text-sm font-medium text-neutral-900">{confirmation.title}</p>
                            <p className="mt-1 text-xs text-neutral-700">{confirmation.message}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {confirmation.affected_fields.map((field) => (
                                <span
                                  key={field}
                                  className="rounded-full bg-white/80 px-3 py-1 text-[11px] text-neutral-700"
                                >
                                  {field}
                                </span>
                              ))}
                            </div>
                            <pre className="mt-3 overflow-auto rounded-2xl bg-white/70 p-3 text-xs text-neutral-700">
                              {JSON.stringify(confirmation.patch, null, 2)}
                            </pre>
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () =>
                                    respondToPendingConfirmation(
                                      message.id,
                                      confirmation,
                                      "confirm",
                                    ),
                                  )
                                }
                                className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs text-white"
                              >
                                确认更新
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () =>
                                    respondToPendingConfirmation(message.id, confirmation, "reject"),
                                  )
                                }
                                className="rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs text-neutral-700"
                              >
                                暂不更新
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {message.memorySuggestions && message.memorySuggestions.length > 0 ? (
                      <div className="mt-3 grid gap-2">
                        {message.memorySuggestions.map((suggestion) => (
                          <div key={suggestion.label} className="rounded-2xl bg-black/5 p-3">
                            <p className="text-xs text-neutral-700">{suggestion.label}</p>
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () =>
                                    respondToMemorySuggestion(message.id, suggestion, "confirm"),
                                  )
                                }
                                className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs text-white"
                              >
                                记住
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () =>
                                    respondToMemorySuggestion(message.id, suggestion, "reject"),
                                  )
                                }
                                className="rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs text-neutral-700"
                              >
                                暂不
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })()
            ))}
          </div>

          <div className="mt-6 flex gap-3">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="min-h-28 flex-1 rounded-[24px] border border-[var(--border)] bg-[#fffaf4] px-4 py-3 text-sm"
            />
            <button
              type="button"
              disabled={isPending}
              onClick={() => startTransition(async () => sendMessage())}
              className="rounded-[24px] bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white"
            >
              {isPending ? "处理中..." : "发送"}
            </button>
          </div>
        </div>
      </div>

      <aside className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_18px_60px_rgba(88,68,46,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-neutral-500">
          推荐试句
        </p>
        <div className="mt-4 grid gap-3">
          {[
            "帮我记录今天早餐：两个鸡蛋、一杯无糖豆浆、两片全麦面包",
            "给我做一份明天的减脂饮食计划",
            "帮我总结一下今天吃得怎么样",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setInput(prompt)}
              className="rounded-2xl border border-[var(--border)] bg-white/80 px-4 py-3 text-left text-sm leading-6 text-neutral-700"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="mt-8">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-neutral-500">
            当前记忆
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {memoryChips.length > 0 ? (
              memoryChips.map((chip) => (
                <button
                  key={`${chip.memoryKey}:${chip.field}`}
                  type="button"
                  onClick={() => startTransition(async () => removeMemoryChip(chip))}
                  className="rounded-full border border-[var(--border)] bg-white/90 px-3 py-2 text-xs text-neutral-700"
                >
                  {chip.label} x
                </button>
              ))
            ) : (
              <p className="text-sm leading-6 text-neutral-600">
                还没有可展示的长期记忆。你可以直接告诉我你的称呼，或说“回答短一点”“别太严格”之类的偏好。
              </p>
            )}
          </div>
        </div>

      </aside>

      {activeTraceMessage?.debugTrace && activeTraceMessage.debugTrace.length > 0 ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(38,26,16,0.42)] p-3 sm:p-6"
          onClick={closeDebugTrace}
        >
          <div
            className="flex h-full w-full flex-col overflow-hidden rounded-[32px] border border-[var(--border)] bg-[#fffaf4] shadow-[0_30px_80px_rgba(40,28,18,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral-500">
                  Debug Trace
                </p>
                <p className="mt-1 text-sm text-neutral-700">
                  当前消息共 {activeTraceMessage.debugTrace.length} 个阶段
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAllTraceEventsExpanded(true)}
                  className="rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm text-neutral-700"
                >
                  全部展开
                </button>
                <button
                  type="button"
                  onClick={() => setAllTraceEventsExpanded(false)}
                  className="rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm text-neutral-700"
                >
                  全部折叠
                </button>
                <button
                  type="button"
                  onClick={closeDebugTrace}
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
                >
                  关闭
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <div className="grid gap-3">
                {activeTraceMessage.debugTrace.map((event) => {
                  const isExpanded = expandedTraceEvents[event.id] ?? false;

                  return (
                    <section
                      key={event.id}
                      className="overflow-hidden rounded-[24px] border border-[rgba(115,86,60,0.14)] bg-white"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
                        <button
                          type="button"
                          onClick={() => toggleTraceEvent(event.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="font-medium text-neutral-900">
                            [{event.iteration}] {event.type}
                          </p>
                          <p className="mt-1 text-[11px] text-neutral-500">{event.timestamp}</p>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyTracePayload(event.id, event.payload)}
                            className="rounded-full border border-[var(--border)] bg-[#fff7ef] px-3 py-1.5 text-xs text-neutral-700"
                          >
                            {copiedTraceEventId === event.id ? "已复制" : "复制 JSON"}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleTraceEvent(event.id)}
                            className="rounded-full border border-[var(--border)] bg-white px-3 py-1.5 text-xs text-neutral-700"
                          >
                            {isExpanded ? "折叠" : "展开"}
                          </button>
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="border-t border-[rgba(115,86,60,0.14)] bg-[#fffdf9] px-4 py-4 sm:px-5">
                          <pre className="overflow-x-auto whitespace-pre-wrap rounded-2xl bg-black/5 p-3 text-xs leading-6 text-neutral-700">
                            {JSON.stringify(event.payload, null, 2)}
                          </pre>
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
