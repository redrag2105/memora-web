import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { getAccountConfig, isMemoryPinSettingsEnabled } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

const pin = z.string().regex(/^[0-9]{4,6}$/);
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("setup"), cardId: z.uuid(), pin }),
  z.strictObject({
    action: z.literal("change"), cardId: z.uuid(), currentPin: pin, newPin: pin,
  }).refine(({ currentPin, newPin }) => currentPin !== newPin),
]);
const result = z.object({ data: z.object({ success: z.literal(true) }) });

const unavailable = "Could not save the PIN. Check the card before trying again.";
const missing = "This Memory card is unavailable.";
const expired = "Sign in again to manage this Memory card.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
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
  if (!config || !isMemoryPinSettingsEnabled()) return respond({ error: missing }, 404);
  if (request.headers.get("Origin") !== (config.origin ?? new URL(request.url).origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: expired }, 401);
  const selection = input.safeParse(await readInput(request));
  if (!selection.success) return respond({ error: "Enter a valid PIN of 4 to 6 digits." }, 400);
  const action = selection.data;
  const changing = action.action === "change";
  const path = `${config.baseUrl}/memory/cards/${action.cardId}`;
  const headers = { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` };
  const options = {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  } as const;
  try {
    const detail = await fetch(path, { ...options, headers, signal: AbortSignal.timeout(8000) });
    if (detail.status === 401) return respond({ error: expired }, 401);
    if ([403, 404].includes(detail.status)) return respond({ error: missing }, 404);
    if (!detail.ok) return respond({ error: unavailable }, 502);

    const card = readOwnedMemoryCard(await detail.json(), action.cardId);
    if (!card) return respond({ error: missing }, 404);
    if (card.status !== "ACTIVE" || card.isLocked || card.hasPin !== changing) {
      return respond({ error: "The card status has changed. Refresh its details before continuing." }, 409);
    }
    const body = changing ? { currentPin: action.currentPin, newPin: action.newPin } : { pin: action.pin };
    const response = await fetch(`${path}/pin`, {
      ...options,
      method: changing ? "PUT" : "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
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
