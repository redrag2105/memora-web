import { z } from "zod";
import { readMemoryPage, readOwnedMemoryCard } from "../../../../lib/memory-cards.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../server/account/session.ts";

const querySchema = z.strictObject({
  page: z.coerce.number().int().positive().optional(),
  card: z.uuid().optional(),
}).refine(({ page, card }) => !card || page === undefined);

const unavailable = "Memory cards are temporarily unavailable. Please try again.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) {
    return respond({ error: "Sign in to see your Memory cards." }, 401);
  }

  const query = new URL(request.url).searchParams;
  const selection = querySchema.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== new Set(query.keys()).size) {
    return respond({ error: "Choose a valid page or Memory card." }, 400);
  }
  const { card, page = 1 } = selection.data;
  const path = card ? `/memory/cards/${card}` : `/memory/cards?page=${page}&limit=12`;
  const notFound = { error: "This Memory card is unavailable." };

  try {
    const response = await fetch(`${config.baseUrl}${path}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (response.status === 401) return respond({ error: "Sign in to see your Memory cards." }, 401);
    if ([403, 404].includes(response.status) && card) return respond(notFound, 404);
    if (response.status === 403) return respond({ error: "This account cannot view Memory cards." }, 403);
    if (!response.ok) return respond({ error: unavailable }, 502);

    const payload: unknown = await response.json();
    if (!card) return respond(readMemoryPage(payload, page));
    const detail = readOwnedMemoryCard(payload, card);
    return detail ? respond({ card: detail }) : respond(notFound, 404);
  } catch {
    return respond({ error: unavailable }, 502);
  }
}
