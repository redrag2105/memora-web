import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import {
  canRevokeMemoryGrant, discloseMemoryGrants, memoryGrantInvitation, memoryGrantInvitationReceipt,
  memoryGrantRevocation, memoryGrantRevokedResponse, readMemoryGrants,
} from "../../../../../lib/memory-grants.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const grantSelection = z.strictObject({ card: z.uuid(), grant: z.uuid().optional() });
const missing = "This Memory card or access grant is unavailable.";
const signIn = "Sign in to manage this Memory card.";
const unavailable = "Access grants are temporarily unavailable. Try again.";
const uncertain = "We could not confirm the change. Refresh access grants to check the current status.";
const inviteUncertain = "We could not confirm the invitation. Refresh access grants before sending another one.";

class MemoryGrantError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(error: unknown, mutationStarted: boolean) {
  if (error instanceof MemoryGrantError) {
    if (error.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
    if (error.status === 409) return respond({ error: "The card or access grant has changed. Refresh and review it again." }, 409);
    if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
  }
  return respond({ error: mutationStarted ? uncertain : unavailable }, 502);
}

function upstream(request: Request, baseUrl: string, accessToken: string, accessExpiresAt: number) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  return async function send(path: string, method: "GET" | "DELETE" | "POST" = "GET", invitation?: { granteeEmail: string; ttlDays: number }) {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new MemoryGrantError(401);
    const response = await fetchFromGateway(baseUrl + path, {
      method,
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`, ...(invitation && { "Content-Type": "application/json" }) },
      ...(invitation && { body: JSON.stringify(invitation) }),
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw new MemoryGrantError(response.status);
    }
    if (response.status !== (method === "POST" ? 201 : 200)) throw new MemoryGrantError(502);
    const data: unknown = await response.json();
    signal.throwIfAborted();
    return data;
  };
}

async function loadGrants(send: ReturnType<typeof upstream>, cardId: string) {
  const path = `/memory/cards/${cardId}`;
  const card = readOwnedMemoryCard(await send(path), cardId);
  if (!card) throw new MemoryGrantError(404);
  if (card.status !== "ACTIVE") throw new MemoryGrantError(409);
  const grantsPath = `${path}/grants`;
  return { grantsPath, grants: readMemoryGrants(await send(grantsPath), cardId) };
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: missing }, 404);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);
  const query = new URL(request.url).searchParams;
  const parsed = grantSelection.safeParse(Object.fromEntries(query));
  if (!parsed.success || query.size !== new Set(query.keys()).size) {
    return respond({ error: "Choose a valid Memory card or access grant." }, 400);
  }
  const { card: cardId, grant: grantId } = parsed.data;
  try {
    const send = upstream(request, config.baseUrl, session.accessToken, session.accessExpiresAt);
    const { grants } = await loadGrants(send, cardId);
    if (!grantId) return respond(discloseMemoryGrants(cardId, grants));
    const selected = grants.find(({ id }) => id === grantId);
    if (!selected) return respond({ error: missing }, 404);
    if (!canRevokeMemoryGrant(selected.status)) throw new MemoryGrantError(409);
    return respond({ cardId, grantId, recipientEmail: selected.granteeEmail });
  } catch (error) {
    return failure(error, false);
  }
}

async function mutate(request: Request, action: "invite" | "revoke") {
  const config = getAccountConfig();
  if (!config) return respond({ error: missing }, 404);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);
  const body = url.search ? undefined : await readGuestOrdersBody(request, 2048);
  if (action === "invite") {
    const input = memoryGrantInvitation.safeParse(body);
    if (!input.success) return respond({ error: "Enter a valid email and confirm the invitation." }, 400);
    return invite(input.data.cardId, input.data.recipientEmail, upstream(request, config.baseUrl, session.accessToken, session.accessExpiresAt));
  }
  const input = memoryGrantRevocation.safeParse(body);
  if (!input.success) return respond({ error: "Review the selected recipient and confirm revocation." }, 400);

  const { cardId, grantId, recipientEmail } = input.data;
  const send = upstream(request, config.baseUrl, session.accessToken, session.accessExpiresAt);
  let mutationStarted = false;
  try {
    const { grantsPath, grants } = await loadGrants(send, cardId);
    const selected = grants.find((grant) => grant.id === grantId);
    if (!selected) return respond({ error: missing }, 404);
    if (selected.granteeEmail.toLowerCase() !== recipientEmail.toLowerCase()) {
      return respond({ error: "The recipient has changed. Refresh the list and review the grant again." }, 409);
    }
    if (selected.status === "REVOKED") return respond(discloseMemoryGrants(cardId, grants));
    if (!canRevokeMemoryGrant(selected.status)) {
      return respond({ error: "This invitation has expired. Refresh the list to check its status." }, 409);
    }
    mutationStarted = true;
    memoryGrantRevokedResponse.parse(await send(`${grantsPath}/${selected.id}`, "DELETE"));
    const updated = readMemoryGrants(await send(grantsPath), cardId);
    if (!updated.some((grant) => grant.id === grantId && grant.status === "REVOKED")) {
      return respond({ error: uncertain }, 502);
    }
    return respond(discloseMemoryGrants(cardId, updated));
  } catch (error) {
    return failure(error, mutationStarted);
  }
}

export const POST = (request: Request) => mutate(request, "invite");
export const DELETE = (request: Request) => mutate(request, "revoke");

async function invite(cardId: string, recipientEmail: string, send: ReturnType<typeof upstream>) {
  const granteeEmail = recipientEmail.toLowerCase();
  let writeStarted = false;
  try {
    const { grantsPath, grants } = await loadGrants(send, cardId);
    if (grants.some((grant) => grant.granteeEmail.toLowerCase() === granteeEmail &&
        (grant.status === "ACTIVE" || (grant.status === "PENDING" && (!grant.inviteExpiresAt || Date.parse(grant.inviteExpiresAt) > Date.now()))))) {
      return respond({ error: "This recipient already has an invitation or access. Review access grants to manage it." }, 409);
    }

    writeStarted = true;
    const { data: receipt } = memoryGrantInvitationReceipt.parse(await send(grantsPath, "POST", { granteeEmail, ttlDays: 7 }));
    if (receipt.memoryCardId !== cardId || receipt.granteeEmail.toLowerCase() !== granteeEmail ||
        Date.parse(receipt.expiresAt) <= Date.now() || grants.some(({ id }) => id === receipt.grantId)) {
      return respond({ error: inviteUncertain }, 502);
    }
    const updated = readMemoryGrants(await send(grantsPath), cardId);
    if (!updated.some((grant) => grant.id === receipt.grantId && grant.granteeEmail.toLowerCase() === granteeEmail &&
        Date.parse(grant.inviteExpiresAt ?? "") === Date.parse(receipt.expiresAt) && canRevokeMemoryGrant(grant.status))) {
      return respond({ error: inviteUncertain }, 502);
    }
    return respond({ ...discloseMemoryGrants(cardId, updated), invitationId: receipt.grantId }, 201);
  } catch (error) {
    // The grant and mail enqueue are separate in BE. A lost response is never a reason to replay automatically.
    return writeStarted ? respond({ error: inviteUncertain }, 502) : failure(error, false);
  }
}
