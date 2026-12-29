import { fetchFromGateway } from "../trusted-client-ip.ts";
import { payOsResumeCommand, pendingPayOsOrder, readPendingPayOsLink } from "../../lib/pay-os-resume.ts";
import { readGuestOrder } from "../../lib/guest-orders.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "This PayOS payment is no longer available. Refresh payment status.";

export async function payOsResume(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) return respond({ error: "This request could not be verified." }, 403);
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to view this payment." : "Sign in again to view this payment.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);
  const input = payOsResumeCommand.safeParse(await readGuestOrdersBody(request, 512)).data;
  if (!input) return respond({ error: "Select a valid payment attempt." }, 400);

  const { orderId, paymentId, amount } = input;
  const { baseUrl } = config;
  const sessionExpiry = expiresAt;
  const path = `/orders/${orderId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };
  async function read(suffix = "") {
    signal.throwIfAborted();
    if (sessionExpiry <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetchFromGateway(baseUrl + path + suffix, {
      headers: { Accept: "application/json", ...authorization }, credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new GuestOrderUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function current() {
    const order = await read();
    if (scope === "guest" && !readGuestOrder(order, orderId)) return null;
    const pending = pendingPayOsOrder(order, orderId, paymentId);
    return pending?.amount === amount && (scope === "account" || pending.allNone) ? pending : null;
  }

  try {
    const first = await current();
    if (!first) return respond({ error: unavailable }, 409);
    const link = readPendingPayOsLink(await read(`/payments/${paymentId}`), orderId, paymentId, first);
    if (!link) return respond({ error: unavailable }, 409);
    const latest = await current();
    if (!latest || latest.pricingSnapshotId !== first.pricingSnapshotId || latest.quoteId !== first.quoteId || latest.stage !== first.stage || latest.expiresAt !== first.expiresAt || latest.allNone !== first.allNone ||
        Date.parse(latest.expiresAt) <= Date.now() || sessionExpiry <= Date.now()) return respond({ error: unavailable }, 409);
    return respond({ url: link, expiresAt: latest.expiresAt });
  } catch (error) {
    if (error instanceof GuestOrderUpstreamError) {
      if (error.status === 401) return respond({ error: auth }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: unavailable }, 404);
      if (error.status === 429) return respond({ error: "Wait before checking this payment again." }, 429);
    }
    return respond({ error: "The PayOS link is temporarily unavailable. Refresh payment status to try again." }, 502);
  }
}
