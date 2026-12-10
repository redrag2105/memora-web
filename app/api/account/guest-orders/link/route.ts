import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { guestLinkRequest } from "../../../../../lib/guest-order-link.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { isGuestOrdersEnabled } from "../../../../../server/guest/config.ts";
import { readGuestOrderLinkCookie } from "../../../../../server/guest/order-session.ts";
import { GuestOrderUpstreamError, guestOrdersJson as json, readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const me = z.object({ statusCode: z.literal(200), data: z.object({ id, email: z.email().max(320) }) });
const identity = z.object({ statusCode: z.literal(200), data: z.object({
  primary: z.object({ id, isPrimaryForUser: z.literal(true), accountLinkedAt: date.optional() }).nullable(),
}) });
const linkedIdentity = z.object({ statusCode: z.literal(200), data: z.object({
  customerIdentityId: id, userId: id, isPrimaryForUser: z.literal(true), accountLinkedAt: date,
}) });
const unavailable = "The guest order link is temporarily unavailable. Check its status before trying again.";
const noProof = "Verify the guest order email to start linking.";
const signIn = "Sign in to the account that should receive these guest orders.";
const differentPrimary = "This account already has a different customer identity. You can still view the orders as a guest.";
const changed = "The account or guest verification changed. Check the details again.";

async function linkGuestOrderIdentity(request: Request, write: boolean) {
  const config = getAccountConfig();
  if (!config || !isGuestOrdersEnabled()) return json({ error: noProof }, 404);
  const url = new URL(request.url);
  const origin = config.origin ?? url.origin;
  if (url.search || (write && request.headers.get("Origin") !== origin)) {
    return json({ error: "This request could not be verified." }, 403);
  }
  const input = write ? guestLinkRequest.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  if (write && !input) return json({ error: "Review both email addresses and confirm the link." }, 400);
  const cookies = request.headers.get("Cookie");
  const proof = readGuestOrderLinkCookie(cookies, config.secret);
  if (!proof) return json({ error: noProof }, 404);
  const session = readAccountSessionCookie(cookies, config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: signIn }, 401);

  const upstream = async (path: string, body?: { guestProof: string }) => {
    if (session.accessExpiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
    if (body && proof.expiresAt <= Date.now()) throw new GuestOrderUpstreamError(409);
    const response = await fetchFromGateway(config.baseUrl + path, {
      method: body ? "POST" : "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}`,
        ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body), credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(body ? 8000 : 5000)]),
    });
    if (response.status === 200) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
  };
  const primaryIdentity = async () => identity.parse(await upstream("/identities/me")).data.primary;
  // IAM revokes guest access for only the linked identity. Leave browser cookies alone so that a newer verification in another tab survives.
  const linked = () => json({ state: "linked" });

  try {
    const [account, primary] = await Promise.all([upstream("/me").then((payload) => me.parse(payload).data), primaryIdentity()]);
    if (primary) return primary.id === proof.identityId && primary.accountLinkedAt ? linked() : json({ error: differentPrimary }, 409);
    const review = createHmac("sha256", config.secret).update(JSON.stringify([
      "guest-order-link", account.id, account.email, proof.identityId, proof.email, proof.guestProof, proof.expiresAt,
    ])).digest("hex");
    if (!input) return json({ state: "review", review, accountEmail: account.email, guestEmail: proof.email });
    if (!timingSafeEqual(Buffer.from(review, "hex"), Buffer.from(input.review, "hex"))) return json({ error: changed }, 409);

    let response: unknown, status: number | undefined;
    try {
      response = await upstream("/identities/link-account", { guestProof: proof.guestProof });
    } catch (error) {
      status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    }
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 429) return json({ error: "Wait before checking the guest order link again." }, 429);
    const saved = await primaryIdentity().catch(() => undefined);
    const receipt = linkedIdentity.safeParse(response).data?.data;
    if (saved?.id === proof.identityId && saved.accountLinkedAt &&
      (!receipt || (receipt.userId === account.id && receipt.customerIdentityId === saved.id &&
        Date.parse(receipt.accountLinkedAt) === Date.parse(saved.accountLinkedAt)))) return linked();
    if (saved && saved.id !== proof.identityId) return json({ error: differentPrimary }, 409);
    if (status && [400, 403, 404, 409].includes(status)) return json({ error: changed }, 409);
    return json({ error: unavailable }, 502);
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 429) return json({ error: "Wait before checking the guest order link again." }, 429);
    return json({ error: unavailable }, 502);
  }
}

export function GET(request: Request) {
  return linkGuestOrderIdentity(request, false);
}

export function POST(request: Request) {
  return linkGuestOrderIdentity(request, true);
}
