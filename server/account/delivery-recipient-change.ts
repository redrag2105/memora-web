import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac } from "node:crypto";
import { readReviewedDeliveryPlace } from "../../lib/delivery-address-lookup.ts";
import { orderForDeliveryQr } from "../../lib/delivery-qr.ts";
import {
  deliveryRecipientChangeInput, deliveryRecipientChangeQuery, deliveryRecipientChangeReceipt, deliveryRecipientChangeStatus,
  type DeliveryRecipientChangeInput,
} from "../../lib/delivery-recipient-change.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { verifyDeliveryAddressReview } from "./delivery-address-review.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "Delivery changes are temporarily unavailable.";
const changed = "The delivery appointment or change request has changed. Check the latest status.";
const uncertain = "We could not confirm your request. You can safely check and retry the same request.";
const addressChanged = "The reviewed address has changed or expired. Check the address again.";

function requestIdFor(secret: Buffer, scope: string, input: DeliveryRecipientChangeInput) {
  // A handover status read has no address or recipient to compare, so the request ID binds the reviewed input.
  const bytes = createHmac("sha256", secret).update(JSON.stringify([
    "address" in input ? "delivery-address-change" : "delivery-recipient", scope, input,
  ])).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function deliveryRecipientChangeRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  const post = request.method === "POST";
  if (post && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }

  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to manage this delivery." : "Sign in again to manage this delivery.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);

  const input = post ? deliveryRecipientChangeInput.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const query = !post && url.searchParams.size === 1 ? deliveryRecipientChangeQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const orderId = input?.orderId ?? query?.order;
  if (!orderId) return respond({ error: "Choose a delivery order and a valid change request." }, 400);
  const { baseUrl, secret } = config;
  const requestId = input && requestIdFor(secret, scope, input);
  const path = `/orders/${orderId}`;
  const sessionExpiry = expiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };

  async function call(endpoint: string, body?: object) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(body ? 8_000 : 5_000)]);
    signal.throwIfAborted();
    if (sessionExpiry <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetchFromGateway(baseUrl + endpoint, {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      headers: { Accept: "application/json", ...authorization, ...(body && { "Content-Type": "application/json" }) },
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== (body ? 201 : 200)) {
      void response.body?.cancel().catch(() => undefined);
      throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function readStatus() {
    const { data } = deliveryRecipientChangeStatus.parse(await call(`${path}/handover`));
    if (data.handoverStatus !== data.status) throw new Error("Mismatched handover status");
    return data;
  }

  const confirmed = (change: { requestId: string; appointmentId?: string; status: string } | undefined) =>
    input && change && change.requestId === requestId && change.appointmentId === input.expectedAppointmentId
      ? respond({ requestId: change.requestId, status: change.status }) : undefined;

  let sent = false;
  try {
    const order = orderForDeliveryQr.safeParse(await call(path)).data?.data;
    if (order?.id !== orderId || (scope === "guest" &&
      (!order.items?.length || order.items.some(({ personalizationPackage }) => personalizationPackage !== "NONE")))) {
      return respond({ error: "Delivery order unavailable." }, 404);
    }
    const current = await readStatus();
    if (current.orderStatus !== order.status) return respond({ error: changed }, 409);
    const booking = current.deliveryAppointment;
    const eligible = order.status === "READY_FOR_HANDOVER" && (current.status === "NOT_STARTED" || current.status === "CREATED") &&
      booking?.status === "SCHEDULED" && current.deliveryChange?.status !== "PENDING";
    if (!input) {
      const appointment = eligible && booking ? { appointmentId: booking.appointmentId, date: booking.date } : null;
      const change = current.deliveryChange;
      return respond({ appointment, change: change ? { requestId: change.requestId, status: change.status } : null });
    }

    const previous = confirmed(current.deliveryChange);
    if (previous) return previous;
    if (!eligible || booking?.appointmentId !== input.expectedAppointmentId || current.deliveryChange?.requestId === requestId) {
      return respond({ error: changed }, 409);
    }
    const { expectedAppointmentId } = input;
    let proposal;
    if ("address" in input) {
      let place;
      try {
        place = readReviewedDeliveryPlace(await call(`/delivery-addresses/places/${encodeURIComponent(input.address.refId)}`));
      } catch (error) {
        if (error instanceof GuestOrderUpstreamError && (error.status === 400 || error.status === 404)) {
          return respond({ error: addressChanged }, 409);
        }
        throw error;
      }
      if (!place || !verifyDeliveryAddressReview(secret, scope, credential, input.address, place)) return respond({ error: addressChanged }, 409);
      proposal = { address: place.address };
    } else {
      proposal = { recipient: input.recipient };
    }
    sent = true;
    const { data } = deliveryRecipientChangeReceipt.parse(await call(`${path}/delivery-appointment/change-requests`, {
      expectedAppointmentId, requestId, ...proposal,
    }));
    const result = confirmed(data);
    if (!result) throw new Error("Mismatched delivery change receipt");
    return result;
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return respond({ error: auth }, 401);
    if (status === 403) return respond({ error: "You cannot manage this delivery." }, 403);
    if (status === 404 && !sent) return respond({ error: "Delivery order unavailable." }, 404);
    if (status === 429) return respond({ error: "Wait before checking this delivery again." }, 429);
    if (sent) {
      try {
        const recovered = confirmed((await readStatus()).deliveryChange);
        if (recovered) return recovered;
      } catch {
        return respond({ error: uncertain, uncertain: true }, 502);
      }
    }
    if (status && [400, 404, 409, 422].includes(status)) return respond({ error: changed }, 409);
    return sent ? respond({ error: uncertain, uncertain: true }, 502) : respond({ error: unavailable }, 502);
  }
}
