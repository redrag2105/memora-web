import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import {
  memoryPin as pin, memoryPinResetChallengeInput, memoryPinResetChallengeReceipt, memoryPinResetInput, memoryPinResetReceipt,
  type MemoryPinResetAction,
} from "../../../../../lib/memory-pin-reset.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("setup"), cardId: z.uuid(), pin }),
  z.strictObject({
    action: z.literal("change"), cardId: z.uuid(), currentPin: pin, newPin: pin,
  }).refine(({ currentPin, newPin }) => currentPin !== newPin),
  memoryPinResetChallengeInput,
  memoryPinResetInput,
]);
const result = z.object({ data: z.object({ success: z.literal(true) }) });

const unavailable = "Could not save the PIN. Check the card before trying again.";
const missing = "This Memory card is unavailable.";
const expired = "Sign in again to manage this Memory card.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function submitReset(action: MemoryPinResetAction, send: (suffix: string, body?: object) => Promise<Response>) {
  const challenge = action.action === "reset-challenge";
  const uncertain = () => respond({ code: "uncertain", error: challenge
    ? "We could not confirm delivery of a reset code. Wait before requesting another email."
    : "We could not confirm whether the PIN changed. Check the new PIN before starting another reset." }, 502);
  try {
    const response = challenge ? await send("/pin/reset/challenge")
      : await send("/pin/reset", { challengeId: action.challengeId, otp: action.otp, newPin: action.newPin });
    if ([409, 404].includes(response.status)) return respond({ code: "changed", error: "The card changed. Refresh its details." }, 409);
    if (response.status === 403) return respond({ code: "verification", error: "Resetting a PIN requires the verified email on your account." }, 403);
    if (response.status === 429) return respond({ code: "rate-limit", error: challenge
      ? "Wait before requesting another reset email."
      : "Too many attempts. Wait before requesting a new reset code." }, 429);
    if (response.status === 401 && !challenge) return respond({ code: "invalid-code", error: "The code is incorrect or expired. Check the latest email for this card." }, 422);
    if (response.status === 401) return respond({ code: "session", error: expired }, 401);
    if (challenge && response.status === 202) {
      const receipt = memoryPinResetChallengeReceipt.safeParse(await response.json());
      if (receipt.success) return respond(receipt.data.data, 202);
    }
    if (!challenge && response.status === 200 && memoryPinResetReceipt.safeParse(await response.json()).success) {
      return respond({ success: true });
    }
    return uncertain();
  } catch {
    return uncertain();
  }
}

async function readInput(request: Request) {
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let value = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) return JSON.parse(value + decoder.decode()) as unknown;
      bytes += part.value.byteLength;
      if (bytes > 1024) {
        await reader.cancel();
        return null;
      }
      value += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: missing }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: expired }, 401);
  const selection = input.safeParse(await readInput(request));
  if (!selection.success) return respond({ error: "Check the PIN details and use 4 to 6 digits for the PIN." }, 400);
  const action = selection.data;
  const changing = action.action === "change";
  const path = `${config.baseUrl}/memory/cards/${action.cardId}`;
  const headers = { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` };
  const options = {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  } as const;
  const send = (suffix: string, body?: object, method: "POST" | "PUT" = "POST") => fetchFromGateway(path + suffix, {
    ...options, method, headers: { ...headers, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  try {
    const detail = await fetchFromGateway(path, { ...options, headers, signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) });
    if (detail.status === 401) return respond({ error: expired }, 401);
    if ([403, 404].includes(detail.status)) return respond({ error: missing }, 404);
    if (!detail.ok) return respond({ error: unavailable }, 502);

    const card = readOwnedMemoryCard(await detail.json(), action.cardId);
    if (!card) return respond({ error: missing }, 404);
    if (session.accessExpiresAt <= Date.now()) return respond({ error: expired }, 401);
    request.signal.throwIfAborted();
    if (action.action === "reset-challenge" || action.action === "reset") {
      if (card.status !== "ACTIVE" || !card.hasPin) {
        return respond({ code: "changed", error: "An active Memory card with an existing PIN is required." }, 409);
      }
      return await submitReset(action, send);
    }
    if (card.status !== "ACTIVE" || card.isLocked || card.hasPin !== changing) {
      return respond({ error: "The card status has changed. Refresh its details before continuing." }, 409);
    }
    const body = changing ? { currentPin: action.currentPin, newPin: action.newPin } : { pin: action.pin };
    const response = await send("/pin", body, changing ? "PUT" : "POST");
    if (response.status === 429 || response.status === 423) {
      return respond({ error: "Please wait and check the card status before trying again." }, response.status);
    }
    if (response.status === 409) return respond({ error: "The card status has changed. Refresh its details." }, 409);
    if (response.status === 404) return respond({ error: missing }, 404);
    if ([400, 401, 403, 422].includes(response.status)) {
      return respond({ error: changing
        ? "Could not change the PIN. Check your current PIN or sign in again."
        : "Could not set the PIN. Check the card status and your session." }, 400);
    }
    if (!response.ok || !result.safeParse(await response.json()).success) return respond({ error: unavailable }, 502);
    return respond({ success: true });
  } catch {
    return respond({ error: unavailable }, 502);
  }
}
