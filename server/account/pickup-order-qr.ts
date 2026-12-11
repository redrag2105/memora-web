import { fetchFromGateway } from "../trusted-client-ip.ts";
import { readAccountOrderDetail, readOrderPickupProgress, readOrderRings } from "../../lib/account-orders.ts";
import { readGuestOrder } from "../../lib/guest-orders.ts";
import { pickupOrderQrInput, pickupOrderQrReceipt, pickupStoreDay } from "../../lib/pickup-order-qr.ts";
import { guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "Ask Store Staff to check the current pickup session.";
const changed = "The pickup code is no longer available. Refresh Store handover status.";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

class PickupQrReadError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

export async function pickupOrderQrRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return json({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return json({ error: "This pickup request could not be verified." }, 403);
  }
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" ? guest.credential : undefined) : account?.accessToken;
  const accessExpiry = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const invalidAccess = "Renew access to this order to view the pickup code.";
  if (!credential || accessExpiry === undefined || accessExpiry <= Date.now()) return json({ error: invalidAccess }, 401);
  const input = pickupOrderQrInput.safeParse(await readGuestOrdersBody(request, 512)).data;
  if (!input) return json({ error: "Choose an order to view its pickup code." }, 400);

  const { orderId } = input;
  const path = `/orders/${orderId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  const { baseUrl } = config;
  const credentialsExpiry = accessExpiry;
  const credentials: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };
  async function read(resource: string) {
    signal.throwIfAborted();
    if (credentialsExpiry <= Date.now()) throw new PickupQrReadError(401);
    const response = await fetchFromGateway(baseUrl + resource, {
      headers: { Accept: "application/json", ...credentials }, cache: "no-store", credentials: "omit", redirect: "error", signal,
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new PickupQrReadError(response.ok ? 502 : response.status);
    }
    return response.json() as Promise<unknown>;
  }

  try {
    const raw = await read(path);
    const detail = scope === "guest" ? readGuestOrder(raw, orderId) : readAccountOrderDetail(raw, orderId);
    if (!detail || detail.order.fulfillmentMode !== "PICKUP") return json({ error: unavailable }, 404);
    if (scope === "account") {
      const rings = readOrderRings(raw);
      if (!rings.length || rings.some(({ personalizationPackage }) => !personalizationPackage)) return json({ error: unavailable }, 404);
    }
    if (detail.order.status !== "READY_FOR_HANDOVER") return json({ error: changed }, 409);
    const readProgress = async () => readOrderPickupProgress(await read(`${path}/handover`), detail.order.status);
    const current = await readProgress();
    if (current.status !== "CREATED" || !current.sessionId || !current.appointmentId || current.scheduledDate !== pickupStoreDay()) {
      return json({ error: changed }, 409);
    }
    const receipt = pickupOrderQrReceipt.safeParse(await read(`/fulfillment/handover-sessions/${current.sessionId}`)).data?.data;
    if (!receipt || receipt.sessionId !== current.sessionId || Date.parse(receipt.expiresAt) <= Date.now()) return json({ error: changed }, 409);
    const latest = await readProgress();
    if (latest.status !== "CREATED" || latest.sessionId !== current.sessionId || latest.appointmentId !== current.appointmentId ||
      latest.scheduledDate !== pickupStoreDay() || Date.parse(receipt.expiresAt) <= Date.now()) return json({ error: changed }, 409);
    return json({ orderId, qrToken: receipt.qrToken, expiresAt: receipt.expiresAt });
  } catch (cause) {
    if (cause instanceof PickupQrReadError) {
      if (cause.status === 401) return json({ error: invalidAccess }, 401);
      if (cause.status === 403 || cause.status === 404) return json({ error: unavailable }, 404);
      if (cause.status === 409) return json({ error: changed }, 409);
      if (cause.status === 429) return json({ error: "Wait a moment before checking the pickup code again." }, 429);
    }
    return json({ error: unavailable }, 502);
  }
}
