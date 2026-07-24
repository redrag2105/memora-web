import type {
  ChatHistoryMessage,
  ChatQueryBody,
  ChatQueryResponse,
} from "@/lib/ai/chat-types";

const DEFAULT_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://dexter-perspiratory-inconveniently.ngrok-free.dev/api";

/** LLM queries can exceed 30–60s — keep client timeout generous. */
export const CHAT_QUERY_TIMEOUT_MS = 120_000;

function getAccessToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    /(?:^|;\s*)(?:accessToken|access_token)=([^;]*)/,
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function chatUrl(path: string): string {
  const base = DEFAULT_BASE.replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

async function chatFetch<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 30_000, ...options } = init;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(chatUrl(path), {
      ...options,
      headers,
      signal: controller.signal,
    });

    const text = await res.text();
    let data: unknown = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // keep raw text
    }

    if (!res.ok) {
      const message =
        typeof data === "object" &&
        data !== null &&
        "message" in data &&
        (data as { message?: unknown }).message
          ? String((data as { message: unknown }).message)
          : typeof data === "string" && data
            ? data
            : res.statusText || `HTTP ${res.status}`;

      if (res.status === 401) {
        throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      }
      throw new Error(message);
    }

    return data as T;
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

export async function askChat(
  body: ChatQueryBody,
): Promise<ChatQueryResponse> {
  return chatFetch<ChatQueryResponse>("/knowledge/chat/query", {
    method: "POST",
    body: JSON.stringify(body),
    timeoutMs: CHAT_QUERY_TIMEOUT_MS,
  });
}

export async function createChatSession(title?: string): Promise<{
  id: string;
  title?: string;
}> {
  return chatFetch("/knowledge/chat/sessions", {
    method: "POST",
    body: JSON.stringify(title ? { title } : {}),
  });
}

export async function listChatSessions(): Promise<unknown> {
  return chatFetch("/knowledge/chat/sessions", { method: "GET" });
}

export async function getChatMessages(
  sessionId: string,
): Promise<ChatHistoryMessage[]> {
  return chatFetch<ChatHistoryMessage[]>(
    `/knowledge/chat/sessions/${sessionId}/messages`,
    { method: "GET" },
  );
}
