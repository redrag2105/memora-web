import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings } from "../../lib/account-orders.ts";
import {
  deliveryAppointmentInput, deliveryAppointmentProgress, deliveryAppointmentQuery, deliveryAppointmentReceipt, deliverySettlement,
} from "../../lib/delivery-appointment.ts";
import { feeAmount } from "../../lib/redelivery-payment.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const dateUnavailable = "The delivery date or its booking options changed. Check the latest dates.";
const unavailable = "Delivery dates are temporarily unavailable.";
const unknown = "We could not confirm the delivery date. Check and retry the same date to verify the booking.";
const orderUnavailable = "Delivery scheduling is unavailable for this order.";

export async function deliveryAppointmentRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: orderUnavailable }, 404);
  const url = new URL(request.url);
  const post = request.method === "POST";
  if (post && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This booking request could not be verified." }, 403);
  }
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to manage this delivery." : "Sign in again to manage this delivery.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);

  const input = post ? deliveryAppointmentInput.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const query = !post && url.searchParams.size === 1 ? deliveryAppointmentQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const orderId = input?.orderId ?? query?.order;
  if (!orderId) return respond({ error: "Choose a valid delivery order and date." }, 400);
  const { baseUrl, secret } = config;
  const sessionExpiry = expiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };

  async function call(suffix: string, body?: object) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(body ? 12_000 : 6_000)]);
    signal.throwIfAborted();
    if (sessionExpiry <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetch(`${baseUrl}/orders/${orderId}${suffix}`, {
      method: body ? "PUT" : "GET", body: body && JSON.stringify(body),
      headers: { Accept: "application/json", ...authorization, ...(body && { "Content-Type": "application/json" }) },
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function readProgress() {
    const { data } = deliveryAppointmentProgress.parse(await call("/handover"));
    if (data.status !== data.handoverStatus) throw new Error("Mismatched handover status");
    return data;
  }

  function unavailableBooking(date: string | null) {
    return input ? respond({ error: dateUnavailable }, 409) : respond({ date, booking: null });
  }

  let sent = false;
  try {
    const payload = await call("");
    const detail = readAccountOrderDetail(payload, orderId);
    if (detail?.order.fulfillmentMode !== "DELIVERY") return respond({ error: orderUnavailable }, 404);
    if (scope === "guest") {
      const rings = readOrderRings(payload);
      if (!rings.length || rings.some(({ personalizationPackage }) => personalizationPackage !== "NONE")) {
        return respond({ error: orderUnavailable }, 404);
      }
    }
    if (detail.order.status !== "READY_FOR_HANDOVER") return unavailableBooking(null);

    const progress = await readProgress();
    const current = progress.deliveryAppointment;
    const approved = progress.deliveryAddress;
    const redeliveryId = progress.redeliveryId && progress.redeliveryAmountDue === feeAmount ? progress.redeliveryId : undefined;
    const point = current ?? (redeliveryId || progress.deliveryChange?.status === "APPROVED" ? approved : undefined);
    const date = current?.status === "SCHEDULED" ? current.date : null;
    if (progress.orderStatus !== detail.order.status || progress.status !== "NOT_STARTED" || progress.sessionId ||
        progress.deliveryChange?.status === "PENDING" || (!redeliveryId && (progress.redeliveryId || progress.redeliveryAmountDue)) ||
        !point || (point.latitude === 0 && point.longitude === 0) ||
        (approved && (approved.latitude !== point.latitude || approved.longitude !== point.longitude)) ||
        (current && (!date || Date.parse(current.paymentDeadlineAt) <= Date.now()))) {
      return unavailableBooking(date);
    }

    const nextPayment = detail.nextPayment;
    if (nextPayment.state === "unavailable" || (nextPayment.state === "ready" && nextPayment.value.amountDue !== 0)) {
      return unavailableBooking(date);
    }
    let invoice;
    try {
      invoice = deliverySettlement.parse(await call("/invoice")).data;
    } catch (error) {
      if (error instanceof GuestOrderUpstreamError && error.status === 404) return unavailableBooking(date);
      throw error;
    }
    if (invoice.orderId !== orderId || invoice.orderNo !== detail.order.orderNo ||
        invoice.remainingAmount !== 0 || invoice.totalPaidAmount < Math.round(invoice.totalAmount)) {
      return unavailableBooking(date);
    }

    const { latitude, longitude } = point;
    const expected = current?.appointmentId ?? null;
    const dates = [...new Set(progress.availableDeliveryDates)].filter((day) => day !== date).sort();
    const proof = (appointmentId: string | null) => createHmac("sha256", secret).update(JSON.stringify([
      "delivery-appointment", scope, credential, orderId, appointmentId, latitude, longitude, invoice.invoiceNo, invoice.issuedAt,
      ...(redeliveryId ? [redeliveryId, feeAmount] : []),
    ])).digest();
    if (!input) return respond({ date, booking: dates.length ? {
      dates, expectedAppointmentId: expected, snapshot: proof(expected).toString("hex"), ...(redeliveryId && { redelivery: true }),
    } : null });

    const { expectedAppointmentId, requestId } = input;
    if (!timingSafeEqual(Buffer.from(input.snapshot, "hex"), proof(expectedAppointmentId))) return respond({ error: dateUnavailable }, 409);
    // A retry may find its new appointment already active. The original appointment ID then permits only an exact BE replay.
    if (expected === expectedAppointmentId ? !dates.includes(input.date) : date !== input.date) return respond({ error: dateUnavailable }, 409);
    sent = true;
    const { data: receipt } = deliveryAppointmentReceipt.parse(await call("/delivery-appointment", {
      date: input.date, ...(expectedAppointmentId && { expectedAppointmentId }), expectedRedeliveryId: redeliveryId ?? "none",
      requestId, latitude, longitude,
    }));
    if (receipt.appointmentId === expectedAppointmentId || receipt.status !== "SCHEDULED" || receipt.date !== input.date ||
        receipt.latitude !== latitude || receipt.longitude !== longitude) return respond({ error: unknown, uncertain: true }, 502);
    const latest = await readProgress();
    const active = latest.deliveryAppointment;
    if (latest.orderStatus !== detail.order.status || latest.redeliveryId !== redeliveryId ||
        (redeliveryId && latest.redeliveryAmountDue !== feeAmount) || active?.appointmentId !== receipt.appointmentId || active.date !== receipt.date ||
        active.status !== "SCHEDULED" || active.latitude !== latitude || active.longitude !== longitude) {
      return respond({ error: unknown, uncertain: true }, 502);
    }
    return respond({ date: active.date });
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return respond({ error: auth }, 401);
    if (status === 403 || status === 404) return respond({ error: orderUnavailable }, 404);
    if (status === 429) return respond({ error: "Wait before checking delivery dates again." }, 429);
    if (status && [400, 409, 422].includes(status)) return respond({ error: dateUnavailable }, 409);
    return sent ? respond({ error: unknown, uncertain: true }, 502) : respond({ error: unavailable }, 502);
  }
}
