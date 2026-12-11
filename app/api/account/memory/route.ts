import { fetchFromGateway } from "../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { memoryShelf, memoryShelfPage, readMemoryPage, readOwnedMemoryCard, type MemoryCard } from "../../../../lib/memory-cards.ts";
import { collectionFailure } from "../../../../lib/customer-collection.ts";
import { collectionAccessFailure, readCollectionGatewayReason } from "../../../../server/account/customer-collection-access.ts";
import { findMemoryOrder, reviewMemoryEditAccess } from "../../../../server/account/memory-edit-access.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../server/guest/orders-http.ts";

const querySchema = z.strictObject({
  page: z.coerce.number().int().positive().optional(),
  card: z.uuid().optional(),
  order: z.uuid().optional(),
  tab: memoryShelf.optional(),
}).refine(({ page, card, order, tab }) => card ? page === undefined && tab === undefined : order === undefined);

const unavailable = "Memory cards are temporarily unavailable. Please try again.";
const notFound = { error: "This Memory card is unavailable." };
const activationInput = z.strictObject({ cardId: z.uuid(), ringItemId: z.uuid() });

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
  const { card, order, page = 1, tab } = selection.data;
  const shelfPath = (index: number) => `/memory/cards?page=${index}&limit=100`;
  const path = card ? `/memory/cards/${card}` : tab ? shelfPath(1) : `/memory/cards?page=${page}&limit=12`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(card && !order ? 10_000 : 8_000)]);
  const read = (endpoint: string) => fetchFromGateway(`${config.baseUrl}${endpoint}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` },
    credentials: "omit", cache: "no-store", redirect: "error", signal,
  });
  let identityUnauthorized = false;
  try {
    const response = await read(path);
    if (response.status === 401) return respond({ error: "Sign in to see your Memory cards." }, 401);
    if (!response.ok && !card) {
      const reason = [400, 409].includes(response.status)
        ? readCollectionGatewayReason(response.status, await response.json().catch(() => null))
        : undefined;
      const failure = await collectionAccessFailure(response.status, reason, async () => {
        const identity = await read("/identities/me");
        identityUnauthorized = identity.status === 401;
        return identity.ok ? identity.json().catch(() => undefined) : undefined;
      });
      if (identityUnauthorized) return respond({ error: "Sign in to see your Memory cards." }, 401);
      return respond({ code: failure.code, error: unavailable }, failure.status);
    }
    if (card && [403, 404].includes(response.status)) return respond(notFound, 404);
    if (card && [400, 409].includes(response.status)) {
      const reason = readCollectionGatewayReason(response.status, await response.json().catch(() => null));
      if (reason) return respond(notFound, 404);
    }
    if (!response.ok) return respond({ error: unavailable }, 502);

    const payload: unknown = await response.json().catch(() => undefined);
    if (!card) {
      try {
        if (!tab) return respond(readMemoryPage(payload, page));
        // The Gateway paginates all statuses together. Apply the shelf filter before paginating the result.
        const first = readMemoryPage(payload, 1);
        if (first.totalPages > 50) throw new Error("Memory shelf exceeds the read limit");
        const cards = new Map<string, MemoryCard>();
        for (const entry of first.cards) cards.set(entry.id.toLowerCase(), entry);
        for (let index = 2; index <= first.totalPages; index++) {
          const next = await read(shelfPath(index));
          if (next.status === 401) return respond({ error: "Sign in to see your Memory cards." }, 401);
          if (!next.ok) return respond({ code: collectionFailure.network, error: unavailable }, 502);
          const result = readMemoryPage(await next.json(), index);
          if (result.totalPages !== first.totalPages) throw new Error("Memory shelf changed during pagination");
          for (const entry of result.cards) {
            const id = entry.id.toLowerCase();
            if (cards.has(id)) throw new Error("Memory shelf changed during pagination");
            cards.set(id, entry);
          }
        }
        return respond(memoryShelfPage([...cards.values()], tab, page));
      } catch {
        return respond({ code: collectionFailure.invalid, error: unavailable }, 502);
      }
    }
    const detail = readOwnedMemoryCard(payload, card);
    if (!detail) return respond(notFound, 404);
    const related = !order && detail.status === "PENDING" && !detail.isLocked
      ? await findMemoryOrder(detail.ringItemId, read, signal) : undefined;
    const orderId = order ?? (related?.state === "found" ? related.orderId : undefined);
    const editAccess = related?.state === "unavailable" || related?.state === "session-expired" ? related.state
      : await reviewMemoryEditAccess(detail, orderId, read, related?.state === "found" ? related.payload : undefined);
    if (editAccess === "session-expired") return respond({ error: "Sign in to see your Memory cards." }, 401);
    return respond({ card: detail, editAccess, orderId });
  } catch {
    return respond({ ...(card ? {} : { code: collectionFailure.network }), error: unavailable }, 502);
  }
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  const renew = () => respond({ error: "Sign in again to retry activation." }, 401);
  if (!session || session.accessExpiresAt <= Date.now()) return renew();

  const input = activationInput.safeParse(await readGuestOrdersBody(request, 1024));
  if (!input.success) return respond({ error: "Choose a valid Memory card." }, 400);
  const { cardId, ringItemId } = input.data;
  const path = `${config.baseUrl}/memory/cards/${cardId}`;
  const headers = { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` };
  const send = (method: "GET" | "POST") => fetchFromGateway(method === "GET" ? path : `${path}/activate`, {
    method, cache: "no-store", redirect: "error", credentials: "omit",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
    headers: method === "GET" ? headers : { ...headers, "Content-Type": "application/json" },
    ...(method === "POST" && { body: "{}" }),
  });
  const readCard = async () => {
    const response = await send("GET");
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      return { status: response.status };
    }
    const card = readOwnedMemoryCard(await response.json(), cardId);
    return { status: 200, card: card?.ringItemId === ringItemId ? card : null };
  };

  let submitted = false;
  const uncertain = () => respond({ error: "Activation could not be confirmed. Refresh the card to check its latest status." }, 502);
  try {
    const before = await readCard();
    if (before.status === 401) return renew();
    if ([403, 404].includes(before.status) || before.card === null) return respond(notFound, 404);
    if (!before.card) return respond({ error: unavailable }, 502);
    if (before.card.status === "ACTIVE") return respond({ card: before.card });
    if (before.card.status !== "PENDING" || before.card.activationState !== "FAILED") {
      return respond({ error: "This card is not ready for an activation retry. Refresh its status." }, 409);
    }
    if (session.accessExpiresAt <= Date.now()) return renew();

    submitted = true;
    const activation = await send("POST").catch(() => undefined);
    void activation?.body?.cancel().catch(() => undefined);
    if (activation?.status === 401) return renew();
    if (activation?.status === 403 || activation?.status === 404) return respond(notFound, 404);

    // The activation command and handover worker both update only a pending card. The owner GET establishes what is now active.
    const after = await readCard();
    if (after.status === 401) return renew();
    if ([403, 404].includes(after.status) || after.card === null) return respond(notFound, 404);
    if (after.card?.status === "ACTIVE") return respond({ card: after.card });
    if (after.card && (activation?.status === 400 || activation?.status === 409)) {
      return respond({ error: "Activation is still pending. Refresh the card before trying again." }, 409);
    }
    return uncertain();
  } catch {
    return submitted ? uncertain() : respond({ error: unavailable }, 502);
  }
}
