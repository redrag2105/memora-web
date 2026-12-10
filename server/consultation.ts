import { fetchFromGateway } from "./trusted-client-ip.ts";
import { z } from "zod";
import {
  consultationAnswer, consultationConversationLimit, consultationConversations, consultationCreated,
  consultationCursor, consultationId, consultationMessageLimit, consultationMessages, consultationWrite,
} from "../lib/account-consultation.ts";

type Actor = { token: string; expiresAt: number };
type ConsultationContext = {
  audience: "account" | "guest";
  config: { baseUrl: string; origin?: string } | null;
  actor: Actor | null;
};

const path = "/ai/conversations";
const querySchema = z.strictObject({ conversation: consultationId.optional(), cursor: consultationCursor.optional() });
const unavailable = "Consultation is temporarily unavailable. Please try again.";
const uncertain = "The request may have been saved. Check the conversation before trying again.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(status: number, writing: boolean, audience: ConsultationContext["audience"]) {
  switch (status) {
    case 400: return respond({ error: "Choose a valid conversation or question." }, 400);
    case 401: return respond({
      error: audience === "guest" ? "Start a guest session to use consultation." : "Sign in to continue your consultation.",
    }, 401);
    case 403: return respond({ error: "This request could not be verified." }, 403);
    case 404: return respond({ error: "This consultation is unavailable." }, 404);
    case 409: return respond({ error: "The conversation has changed. Refresh the history." }, 409);
    case 410: {
      if (audience === "guest") return respond({ error: "This guest session is no longer available." }, 410);
      break;
    }
    case 429: return respond({ error: "Please wait before sending another question." }, 429);
  }
  return respond({ error: writing ? uncertain : unavailable }, [503, 504].includes(status) ? status : 502);
}

async function readInput(request: Request) {
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) return JSON.parse(text + decoder.decode()) as unknown;
      size += part.value.byteLength;
      if (size > 13_000) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      text += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function handleConsultation(request: Request, writing: boolean, { audience, config, actor }: ConsultationContext) {
  const fail = (status: number) => failure(status, writing, audience);
  if (!config) return fail(404);
  const url = new URL(request.url);
  if (writing && request.headers.get("Origin") !== (config.origin ?? url.origin)) return fail(403);
  if (!actor || actor.expiresAt <= Date.now()) return fail(401);
  if (url.searchParams.size !== new Set(url.searchParams.keys()).size) return fail(400);

  const selection = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!selection.success || (writing && url.searchParams.size !== 0)) return fail(400);
  const { conversation, cursor } = selection.data;
  let upstreamPath = path;
  let body: { question?: string; templateId?: string } | undefined;
  let responseSchema: z.ZodType;
  if (writing) {
    const input = consultationWrite.safeParse(await readInput(request));
    if (!input.success) return fail(400);
    const action = input.data;
    if (action.action === "send") {
      upstreamPath = `${path}/${action.conversationId}/messages`;
      body = { question: action.question, ...(action.templateId && { templateId: action.templateId }) };
      responseSchema = consultationAnswer;
    } else {
      body = {};
      responseSchema = consultationCreated;
    }
  } else {
    const params = new URLSearchParams({ limit: String(conversation ? consultationMessageLimit : consultationConversationLimit) });
    if (cursor) params.set("cursor", cursor);
    upstreamPath = `${path}${conversation ? `/${conversation}/messages` : ""}?${params}`;
    responseSchema = conversation ? consultationMessages : consultationConversations;
  }

  const success = writing ? 201 : 200;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(writing ? 28_000 : 8_000)]);
  try {
    if (actor.expiresAt <= Date.now()) return fail(401);
    signal.throwIfAborted();
    const headers = new Headers({ Accept: "application/json" });
    if (audience === "guest") headers.set("X-Guest-Session", actor.token);
    else headers.set("Authorization", `Bearer ${actor.token}`);
    if (writing) headers.set("Content-Type", "application/json");
    const response = await fetchFromGateway(config.baseUrl + upstreamPath, {
      method: writing ? "POST" : "GET",
      headers,
      body: writing ? JSON.stringify(body) : undefined,
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return fail(response.status === 401 && audience === "guest" ? 410 : response.status);
    }
    if (response.status !== success) return fail(502);
    const envelope = z.object({ statusCode: z.literal(success), data: responseSchema }).parse(await response.json());
    return respond(envelope.data, success);
  } catch {
    return fail(502);
  }
}
