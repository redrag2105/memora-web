import { fetchFromGateway } from "../trusted-client-ip.ts";
import { getAccountConfig } from "../account/config.ts";
import { isGuestOrdersEnabled } from "./config.ts";
import { readGuestOrderSession, type GuestOrderAccess } from "./order-session.ts";

export const guestOrdersUnavailable = "Guest orders are temporarily unavailable. Try again.";

export class GuestOrderUpstreamError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code?: string) {
    super(guestOrdersUnavailable);
    this.status = status;
    this.code = code;
  }
}

export function guestOrdersJson(data: unknown, status = 200, cookies?: string | readonly string[]) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (typeof cookies === "string") headers.append("Set-Cookie", cookies);
  else for (const cookie of cookies ?? []) headers.append("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

export function guestOrdersRequest(request: Request) {
  if (!isGuestOrdersEnabled()) return null;
  const config = getAccountConfig();
  if (!config) return null;
  const url = new URL(request.url);
  const origin = config.origin ?? url.origin;
  return {
    ...config, url, secure: origin.startsWith("https:"),
    sameOrigin: request.headers.get("Origin") === origin,
    session: readGuestOrderSession(request.headers.get("Cookie"), config.secret),
  };
}

async function fetchGuestOrderRecord(
  url: string, session: GuestOrderAccess, signal: AbortSignal, accept: "application/json" | "application/pdf",
  confirmation?: { quoteId: string },
) {
  signal.throwIfAborted();
  if (session.expiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
  const response = await fetchFromGateway(url, {
    headers: {
      Accept: accept, "X-Guest-Access": session.credential,
      ...(confirmation && { "Content-Type": "application/json" }),
    },
    ...(confirmation && { method: "POST", body: JSON.stringify(confirmation) }),
    credentials: "omit", redirect: "error", cache: "no-store", signal,
  });
  if (response.status !== 200) {
    void response.body?.cancel().catch(() => undefined);
    throw new GuestOrderUpstreamError(response.status);
  }
  return response;
}

export function guestOrdersUpstream(baseUrl: string, session: GuestOrderAccess, signal: AbortSignal) {
  return async (path: string, confirmation?: { quoteId: string }): Promise<unknown> =>
    (await fetchGuestOrderRecord(baseUrl + path, session, signal, "application/json", confirmation)).json();
}

export function fetchGuestOrderPdf(baseUrl: string, path: string, session: GuestOrderAccess, signal: AbortSignal) {
  return fetchGuestOrderRecord(`${baseUrl}${path}?format=pdf`, session, signal, "application/pdf");
}

export async function readGuestOrdersBody(request: Request, maxLength: number): Promise<unknown> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      Number(request.headers.get("Content-Length")) > maxLength || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let count = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      count += value.byteLength;
      if (count > maxLength) return null;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
