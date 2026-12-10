import { fetchFromGateway } from "./trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { consultationConversationLimit, consultationConversations } from "../lib/account-consultation.ts";
import { consultationClaimHeader, consultationClaimKey } from "../lib/consultation-claim.ts";
import type { AccountConfig } from "./account/config.ts";
import { getConsultationAccountConfig } from "./account/consultation-config.ts";
import { readAccountSessionCookie } from "./account/session.ts";
import { isGuestConsultationEnabled } from "./guest/config.ts";
import { guestConsultationClaimCookie, readGuestConsultationClaim, readGuestSession } from "./guest/session.ts";

const unavailable = "Guest conversations could not be checked.";
const changed = "The guest history or signed-in session changed. Check for guest conversations again.";
const uncertain = "The move could not be confirmed. Check your account and guest conversations before trying again.";
const conversationPage = z.object({ statusCode: z.literal(200), data: consultationConversations });
const claimReceipt = z.object({ statusCode: z.literal(200), data: z.object({ claimedCount: z.int().nonnegative().default(0) }) });
type Thread = z.output<typeof consultationConversations>["items"][number];

function getConfig() {
  return isGuestConsultationEnabled() ? getConsultationAccountConfig() : null;
}

function json(data: object, status = 200, cookie?: string) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...(cookie && { "Set-Cookie": cookie }) } });
}

function responseError(status: number, message = unavailable, cookie?: string) {
  return json({ error: message }, status, cookie);
}

function accountSession(request: Request, config: AccountConfig) {
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  return session && session.accessExpiresAt > Date.now() ? session : null;
}

function digest(config: AccountConfig, context: string, payload: unknown) {
  return createHmac("sha256", config.secret).update(context).update("\0").update(JSON.stringify(payload)).digest("hex");
}

function accountKey(config: AccountConfig, token: string) {
  return digest(config, "consultation-claim-account", token);
}

function guestRevision(config: AccountConfig, token: string, threads: Thread[]) {
  const state = threads.map(({ id, status, title, startedAt, lastMessageAt }) => [id, status, title, startedAt, lastMessageAt]);
  return digest(config, "consultation-claim-guest", [token, state]);
}

function parseReview(request: Request, config: AccountConfig) {
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) return null;
  const parts = request.headers.get(consultationClaimHeader)?.split(".");
  return z.tuple([consultationClaimKey, consultationClaimKey]).safeParse(parts).data ?? null;
}

function matches(actual: string, expected: string) {
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

class ConsultationUpstreamError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function upstream(config: AccountConfig, signal: AbortSignal) {
  return async (path: string, auth: { bearer?: string; guest?: string }, method: "GET" | "POST" = "GET") => {
    const response = await fetchFromGateway(`${config.baseUrl}/ai/conversations${path}`, {
      method, signal, credentials: "omit", redirect: "error", cache: "no-store",
      headers: { Accept: "application/json", ...(auth.bearer && { Authorization: `Bearer ${auth.bearer}` }),
        ...(auth.guest && { "X-Guest-Session": auth.guest }) },
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new ConsultationUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  };
}

async function readThreads(read: ReturnType<typeof upstream>, auth: { bearer?: string; guest?: string }, target?: Set<string>) {
  const threads = new Map<string, Thread>();
  const cursors = new Set<string>();
  const missing = target && new Set(target);
  let nextCursor: string | null = null;
  do {
    const params = new URLSearchParams({ limit: String(consultationConversationLimit) });
    if (nextCursor) params.set("cursor", nextCursor);
    const page = conversationPage.parse(await read(`?${params}`, auth)).data;
    for (const thread of page.items) {
      if (threads.has(thread.id)) throw new Error("Duplicate conversation");
      threads.set(thread.id, thread);
      missing?.delete(thread.id);
    }
    if (missing?.size === 0) break;
    nextCursor = page.nextCursor;
    if (nextCursor) {
      if (!page.items.length || cursors.has(nextCursor)) throw new Error("Invalid conversation cursor");
      cursors.add(nextCursor);
    }
  } while (nextCursor);
  return [...threads.values()];
}

function secureCookie(request: Request, config: AccountConfig) {
  return (config.origin ?? request.url).startsWith("https:");
}

export function readConsultationClaimAccount(request: Request) {
  const config = getConfig();
  if (!config) return responseError(404);
  const account = accountSession(request, config);
  return account ? json({ key: accountKey(config, account.accessToken) }) : responseError(401, "Sign in to move guest conversations.");
}

export async function previewGuestConsultations(request: Request) {
  const config = getConfig();
  if (!config) return responseError(404);
  const guest = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!guest) return json({ count: 0 });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  try {
    const threads = await readThreads(upstream(config, signal), { guest: guest.token });
    return json({ count: threads.length, ...(threads.length && { revision: guestRevision(config, guest.token, threads) }) });
  } catch (error) {
    return error instanceof ConsultationUpstreamError && error.status === 401 ? json({ count: 0 }) : responseError(502);
  }
}

export function prepareConsultationClaim(request: Request) {
  const config = getConfig();
  if (!config) return responseError(404);
  if (!parseReview(request, config)) return responseError(403, changed);
  const guest = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!guest) return responseError(409, changed);
  // The regular guest session is scoped to /api/guest. This short-lived encrypted
  // copy is scoped to the transfer alone and leaves the original Cart session intact.
  const bridge = guestConsultationClaimCookie(guest, config.secret, secureCookie(request, config));
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store", "Set-Cookie": bridge } });
}

export async function claimGuestConsultations(request: Request) {
  const config = getConfig();
  if (!config) return responseError(404);
  const review = parseReview(request, config);
  if (!review) return responseError(403, changed);
  const clear = guestConsultationClaimCookie(null, config.secret, secureCookie(request, config));
  const account = accountSession(request, config);
  if (!account) return responseError(401, "Sign in to move guest conversations.", clear);
  const guest = readGuestConsultationClaim(request.headers.get("Cookie"), config.secret);
  if (!guest || !matches(accountKey(config, account.accessToken), review[0])) return responseError(409, changed, clear);
  const read = upstream(config, AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]));
  const readGuest = { guest: guest.token };
  const readAccount = { bearer: account.accessToken };
  let attempted = false;
  try {
    const before = await readThreads(read, readGuest);
    if (!before.length || !matches(guestRevision(config, guest.token, before), review[1]) ||
        Math.min(guest.expiresAt, account.accessExpiresAt) <= Date.now()) return responseError(409, changed, clear);
    const expectedIds = new Set(before.map(({ id }) => id));
    attempted = true;
    const write = upstream(config, AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]));
    const result = await write("/claim-guest", { ...readAccount, ...readGuest }, "POST")
      .then((payload) => claimReceipt.safeParse(payload).data?.data).catch((error: unknown) => {
        if (error instanceof ConsultationUpstreamError && error.status < 500 && error.status !== 409) throw error;
        return undefined;
      });
    const confirm = upstream(config, AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]));
    const [accountThreads, remaining] = await Promise.all([readThreads(confirm, readAccount, expectedIds), readThreads(confirm, readGuest)]);
    const moved = new Set(accountThreads.map(({ id }) => id));
    if ((result && result.claimedCount > expectedIds.size) ||
        before.some(({ id }) => !moved.has(id)) || remaining.some(({ id }) => expectedIds.has(id))) {
      return responseError(502, uncertain, clear);
    }
    return json({ count: expectedIds.size }, 200, clear);
  } catch (error) {
    if (error instanceof ConsultationUpstreamError) {
      if (error.status === 401) return responseError(409, changed, clear);
      if (error.status === 429) return responseError(429, "Wait a moment, then check the guest conversations again.", clear);
    }
    return responseError(502, attempted ? uncertain : unavailable, clear);
  }
}
