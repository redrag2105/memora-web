import type {
  ChatHistoryMessage,
  ChatQueryBody,
  ChatQueryResponse,
} from "@/lib/ai/chat-types";
import { getApiBaseUrl } from "@/lib/api-base";
import {
  legacyStorageKey,
  readAndMigrateStorageValue,
  storageKey,
} from "@/lib/brand";

/**
 * Web chat uses guest session APIs only:
 * `{API_BASE_URL}/knowledge/chat/guest/*` + cookie `guest_session_id`.
 * `API_BASE_URL` must end with `/api/v1`.
 */
const GUEST_CHAT_BASE = () => `${getApiBaseUrl()}/knowledge/chat/guest`;
const USE_PROTOTYPE_CHAT = process.env.NEXT_PUBLIC_USE_REAL_API !== "true";
const MOCK_CHAT_STORAGE_KEY = storageKey("prototype.chat");
const LEGACY_MOCK_CHAT_STORAGE_KEY = legacyStorageKey("prototype.chat");

/** LLM / RAG queries can take a while. */
export const CHAT_QUERY_TIMEOUT_MS = 120_000;

export const GUEST_CHAT_SESSION_STORAGE_KEY = storageKey("guestChatSessionId");
const LEGACY_GUEST_CHAT_SESSION_STORAGE_KEY =
  legacyStorageKey("guestChatSessionId");

export type ChatSession = {
  id: string;
  workspaceId?: string;
  userId?: string;
  guestSessionId?: string;
  title?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ChatMessagesPage = {
  messages: ChatHistoryMessage[];
  hasMore: boolean;
  nextCursor: string | null;
};

type MockChatStore = {
  sessions: ChatSession[];
  messages: Record<string, ChatHistoryMessage[]>;
};

function readMockChatStore(): MockChatStore {
  if (typeof window === "undefined") return { sessions: [], messages: {} };
  try {
    const raw = readAndMigrateStorageValue(
      window.localStorage,
      MOCK_CHAT_STORAGE_KEY,
      [LEGACY_MOCK_CHAT_STORAGE_KEY],
    );
    return raw
      ? (JSON.parse(raw) as MockChatStore)
      : { sessions: [], messages: {} };
  } catch {
    return { sessions: [], messages: {} };
  }
}

function writeMockChatStore(store: MockChatStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MOCK_CHAT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // The chat still works for the current interaction when storage is blocked.
  }
}

function mockId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function mockAnswer(question: string): string {
  const normalized = question.toLowerCase();
  if (normalized.includes("budget") || normalized.includes("price")) {
    return "For the prototype, start with **Aurelia Line** or **Nocturne Band**. The price shown in Studio is an estimate; a Provisional Quote is created only after you continue to an Order.";
  }
  if (normalized.includes("sound") || normalized.includes("voice")) {
    return "Choose the **Soundwave** package. MF-01 shows only a fixed preview. After the Order and deposit, you record or upload audio from your own device and adjust the waveform created from that audio.";
  }
  if (normalized.includes("finger")) {
    return "Choose the **Fingerprint** package. The Studio uses a fixed preview; the actual fingerprint is captured in store by Staff after the Order deposit is confirmed.";
  }
  if (normalized.includes("two") || normalized.includes("couple")) {
    return "Add Ring Item 2 in Studio. If both rings use the same package, you will explicitly choose a **shared** or **separate** source. Each ring still keeps its own design and Memory.";
  }
  return "I can help you compare **Fingerprint** and **Soundwave**, choose a material, or configure one or two rings before adding them to your cart. I only recommend options—the final choice remains yours.";
}

function unwrapData<T>(payload: unknown): T {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "data" in payload &&
    (payload as { data: unknown }).data != null
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function errorMessage(data: unknown, fallback: string): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    (data as { message?: unknown }).message
  ) {
    const msg = (data as { message: unknown }).message;
    return Array.isArray(msg) ? msg.join(", ") : String(msg);
  }
  if (typeof data === "string" && data) return data;
  return fallback;
}

async function guestChatFetch<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 30_000, ...options } = init;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const suffix = path.startsWith("/") ? path : `/${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${GUEST_CHAT_BASE()}${suffix}`, {
      ...options,
      headers,
      credentials: "include",
      signal: controller.signal,
    });

    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }

    if (!res.ok) {
      throw new Error(
        errorMessage(json, res.statusText || `HTTP ${res.status}`),
      );
    }

    // Some proxies return empty body (204) on error paths — treat as failure.
    if (res.status === 204 || json == null || json === "") {
      throw new Error(
        errorMessage(json, "Phản hồi trống từ máy chủ. Vui lòng thử lại."),
      );
    }

    return unwrapData<T>(json);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "Phản hồi đang mất nhiều thời gian hơn dự kiến. Vui lòng thử lại.",
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeQueryResponse(raw: unknown): ChatQueryResponse {
  const data = unwrapData<ChatQueryResponse>(raw);
  return {
    messageId: data.messageId || "",
    sessionId: data.sessionId || "",
    type: data.type || "",
    intent: data.intent || "",
    answer: data.answer || "",
    sources: data.sources ?? [],
    suggestedProducts: data.suggestedProducts ?? [],
    suggestedPackages: data.suggestedPackages ?? [],
    missingFields: data.missingFields ?? [],
    productFilters: data.productFilters ?? {},
    shouldAskClarifyingQuestion: Boolean(data.shouldAskClarifyingQuestion),
    clarificationData: data.clarificationData ?? null,
    suggestionChips: data.suggestionChips ?? [],
  };
}

function normalizeSession(raw: unknown): ChatSession {
  const root = unwrapData<ChatSession | { session: ChatSession; id?: string }>(
    raw,
  );

  if (
    typeof root === "object" &&
    root !== null &&
    "session" in root &&
    root.session
  ) {
    return root.session;
  }

  return root as ChatSession;
}

export function getStoredGuestChatSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return readAndMigrateStorageValue(
      window.localStorage,
      GUEST_CHAT_SESSION_STORAGE_KEY,
      [LEGACY_GUEST_CHAT_SESSION_STORAGE_KEY],
    );
  } catch {
    return null;
  }
}

export function setStoredGuestChatSessionId(sessionId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!sessionId) {
      window.localStorage.removeItem(GUEST_CHAT_SESSION_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_GUEST_CHAT_SESSION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(GUEST_CHAT_SESSION_STORAGE_KEY, sessionId);
  } catch {
    // ignore quota / private mode
  }
}

/** POST /api/v1/knowledge/chat/guest/sessions */
export async function createChatSession(title?: string): Promise<ChatSession> {
  if (USE_PROTOTYPE_CHAT) {
    const store = readMockChatStore();
    const now = new Date().toISOString();
    const session = {
      id: mockId("chat"),
      title: title || "Guided consultation",
      createdAt: now,
      updatedAt: now,
    } satisfies ChatSession;
    store.sessions.unshift(session);
    store.messages[session.id] = [];
    writeMockChatStore(store);
    return session;
  }
  const raw = await guestChatFetch<unknown>("/sessions", {
    method: "POST",
    body: JSON.stringify(title ? { title } : {}),
  });
  return normalizeSession(raw);
}

/** GET /api/v1/knowledge/chat/guest/sessions */
export async function listChatSessions(): Promise<ChatSession[]> {
  if (USE_PROTOTYPE_CHAT) return readMockChatStore().sessions;
  const raw = await guestChatFetch<unknown>("/sessions", { method: "GET" });
  const data = unwrapData<ChatSession[] | { sessions: ChatSession[] }>(raw);
  if (Array.isArray(data)) return data;
  if (
    typeof data === "object" &&
    data !== null &&
    "sessions" in data &&
    Array.isArray((data as { sessions: ChatSession[] }).sessions)
  ) {
    return (data as { sessions: ChatSession[] }).sessions;
  }
  return [];
}

/**
 * Resolve the latest guest chat session for this browser:
 * 1) localStorage id (if still present in session list)
 * 2) else newest session from GET /sessions
 */
export async function resolveLatestGuestChatSessionId(): Promise<
  string | undefined
> {
  const stored = getStoredGuestChatSessionId();
  const sessions = await listChatSessions().catch(() => [] as ChatSession[]);

  if (stored && sessions.some((s) => s.id === stored)) {
    return stored;
  }

  if (sessions.length === 0) {
    return stored || undefined;
  }

  const sorted = [...sessions].sort((a, b) => {
    const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
    return tb - ta;
  });

  return sorted[0]?.id;
}

/**
 * GET /api/v1/knowledge/chat/guest/sessions/:id/messages?limit=&before=
 * Cursor page: first call omit `before`; next use `nextCursor`.
 */
export async function getChatMessages(
  sessionId: string,
  opts: { limit?: number; before?: string | null } = {},
): Promise<ChatMessagesPage> {
  if (USE_PROTOTYPE_CHAT) {
    const messages = readMockChatStore().messages[sessionId] ?? [];
    return { messages, hasMore: false, nextCursor: null };
  }
  const limit = Math.min(Math.max(opts.limit ?? 30, 1), 100);
  const params = new URLSearchParams({ limit: String(limit) });
  if (opts.before) params.set("before", opts.before);

  const raw = await guestChatFetch<unknown>(
    `/sessions/${sessionId}/messages?${params.toString()}`,
    { method: "GET" },
  );

  const data = unwrapData<
    | ChatHistoryMessage[]
    | {
        messages?: ChatHistoryMessage[];
        hasMore?: boolean;
        nextCursor?: string | null;
      }
  >(raw);

  if (Array.isArray(data)) {
    return { messages: data, hasMore: false, nextCursor: null };
  }

  const messages = Array.isArray(data?.messages) ? data.messages : [];
  return {
    messages,
    hasMore: Boolean(data?.hasMore),
    nextCursor: data?.nextCursor ?? null,
  };
}

/**
 * Ensure a guest chat session exists, then ask.
 * Web always goes through session APIs (cookie `guest_session_id`).
 *
 * If the cookie was dropped (cross-origin SameSite) and the stored
 * chatSessionId belongs to another guest, BE returns 404 — recreate once.
 */
export async function askChat(body: ChatQueryBody): Promise<ChatQueryResponse> {
  if (USE_PROTOTYPE_CHAT) {
    let sessionId = body.chatSessionId;
    if (!sessionId) {
      const session = await createChatSession(
        body.question.slice(0, 80) || "Guided consultation",
      );
      sessionId = session.id;
      setStoredGuestChatSessionId(sessionId);
    }

    const store = readMockChatStore();
    const now = new Date().toISOString();
    const answer = mockAnswer(body.question);
    const userMessage: ChatHistoryMessage = {
      id: mockId("user"),
      sessionId,
      role: "user",
      content: body.question,
      createdAt: now,
    };
    const assistantMessage: ChatHistoryMessage = {
      id: mockId("assistant"),
      sessionId,
      role: "assistant",
      content: answer,
      intent: "guided_selling",
      type: "answer",
      createdAt: now,
    };
    store.messages[sessionId] = [
      ...(store.messages[sessionId] ?? []),
      userMessage,
      assistantMessage,
    ];
    store.sessions = store.sessions.map((session) =>
      session.id === sessionId ? { ...session, updatedAt: now } : session,
    );
    writeMockChatStore(store);

    return {
      messageId: assistantMessage.id,
      sessionId,
      type: "answer",
      intent: "guided_selling",
      answer,
      sources: [],
      suggestedProducts: [],
      suggestedPackages: [],
      missingFields: [],
      productFilters: {},
      shouldAskClarifyingQuestion: false,
      clarificationData: null,
      suggestionChips: [],
    };
  }

  const run = async (chatSessionId?: string) => {
    let sessionId = chatSessionId;

    if (!sessionId) {
      const session = await createChatSession(
        body.question.slice(0, 80) || "Tư vấn nhẫn",
      );
      sessionId = session.id;
      if (!sessionId) {
        throw new Error("Không tạo được phiên chat.");
      }
      setStoredGuestChatSessionId(sessionId);
    }

    const raw = await guestChatFetch<unknown>("/query", {
      method: "POST",
      body: JSON.stringify({
        question: body.question,
        chatSessionId: sessionId,
      }),
      timeoutMs: CHAT_QUERY_TIMEOUT_MS,
    });

    const result = normalizeQueryResponse(raw);
    if (!result.sessionId) result.sessionId = sessionId;
    return result;
  };

  try {
    return await run(body.chatSessionId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const sessionLost = /chat session not found/i.test(msg);
    if (!sessionLost) throw err;

    setStoredGuestChatSessionId(null);
    return run(undefined);
  }
}
