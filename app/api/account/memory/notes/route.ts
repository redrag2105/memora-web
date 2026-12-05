import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { isEligibleForSavedNotes, readMemoryNotes } from "../../../../../lib/memory-notes.ts";
import { getAccountConfig, isMemoryNotesEnabled } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

const cardQuery = z.strictObject({ card: z.uuid() });
const unavailable = "Saved notes are temporarily unavailable. Please try again.";
const missing = "This Memory card is unavailable.";
const ineligible = "Saved notes are unavailable for this card. Refresh the card to check its settings.";
const signIn = "Sign in to see your saved notes.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config || !isMemoryNotesEnabled()) return respond({ error: missing }, 404);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

  const query = new URL(request.url).searchParams;
  const selection = cardQuery.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== 1) return respond({ error: "Choose a valid Memory card." }, 400);
  const { card: cardId } = selection.data;
  const path = `${config.baseUrl}/memory/cards/${cardId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  const authorization = `Bearer ${session.accessToken}`;
  async function send(url: string) {
    return fetch(url, {
      headers: { Accept: "application/json", Authorization: authorization },
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
  }

  async function verifyCard() {
    const response = await send(path);
    if (response.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(response.status)) return respond({ error: missing }, 404);
    if (response.status !== 200) return respond({ error: unavailable }, 502);
    const card = readOwnedMemoryCard(await response.json(), cardId);
    if (!card) return respond({ error: missing }, 404);
    if (!isEligibleForSavedNotes(card)) return respond({ error: ineligible }, 409);
    return null;
  }

  try {
    const before = await verifyCard();
    if (before) return before;
    const response = await send(`${path}/contents`);
    if (response.status === 401) return respond({ error: signIn }, 401);
    if ([400, 403, 404].includes(response.status)) return respond({ error: ineligible }, 409);
    if (response.status !== 200) return respond({ error: unavailable }, 502);
    const notes = readMemoryNotes(await response.json(), cardId);
    const after = await verifyCard();
    return after ?? respond(notes);
  } catch {
    return respond({ error: unavailable }, 502);
  }
}
