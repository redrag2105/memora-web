import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings } from "../../lib/account-orders.ts";
import {
  deliveryAppointmentInput, deliveryAppointmentProgress, deliveryAppointmentQuery, deliveryAppointmentReceipt, deliverySettlement,
  deliveryWindowInput, deliveryWindowReceipt, type DeliveryAppointmentView,
} from "../../lib/delivery-appointment.ts";
import { checkoutDeliveryPlace, readDeliveryAddressLookup, readReviewedDeliveryPlace } from "../../lib/delivery-address-lookup.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";
import { trustedGatewayHeaders } from "../trusted-client-ip.ts";

const dateUnavailable = "The delivery date or its booking options changed. Check the latest dates.";
const unavailable = "Delivery dates are temporarily unavailable.";
const unknown = "We could not confirm the delivery date. Check and retry the same date to verify the booking.";
const orderUnavailable = "Delivery scheduling is unavailable for this order.";
const windowChanged = "The delivery window changed or the reply deadline passed. Check the latest schedule.";
const windowUnconfirmed = "We could not confirm your reply. Retry the same response or check the latest schedule.";
const homeDeliveryClosed = "Home delivery has closed for this order. Open the order for Store pickup details.";

export async function deliveryAppointmentRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: orderUnavailable }, 404);
  const url = new URL(request.url);
  const post = request.method === "POST";
  const responding = request.method === "PATCH";
  if ((post || responding) && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This booking request could not be verified." }, 403);
  }
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to manage this delivery." : "Sign in again to manage this delivery.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);

  const input = post ? deliveryAppointmentInput.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const windowInput = responding ? deliveryWindowInput.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const query = !post && !responding && url.searchParams.size === 1
    ? deliveryAppointmentQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const orderId = input?.orderId ?? windowInput?.orderId ?? query?.order;
  if (!orderId) return respond({ error: "Choose a valid delivery order and date." }, 400);
  const { baseUrl, secret } = config;
  const sessionExpiry = expiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };

  async function send(path: string, body?: object, method = body ? "PUT" : "GET") {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(body ? 12_000 : 6_000)]);
    signal.throwIfAborted();
    if (sessionExpiry <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetch(baseUrl + path, {
      method, body: body && JSON.stringify(body),
      headers: { Accept: "application/json", ...authorization, ...await trustedGatewayHeaders(request.headers), ...(body && { "Content-Type": "application/json" }) },
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== 200) {
      const conflict = response.status === 409 ? await response.json().catch(() => null) : null;
      if (response.status !== 409) void response.body?.cancel().catch(() => undefined);
      const code = typeof conflict?.message === "string" ? conflict.message.split(":", 1)[0] : undefined;
      throw new GuestOrderUpstreamError(response.ok ? 502 : response.status, code);
    }
    return response.json() as Promise<unknown>;
  }

  const call = (suffix: string, body?: object, method?: string) => send(`/orders/${orderId}${suffix}`, body, method);

  async function readOriginalPin(payload: unknown) {
    const { data } = payload as { data?: { deliveryAddressJson?: unknown } };
    if (typeof data?.deliveryAddressJson !== "string") return;
    const { street, city, ward, wardCode } = JSON.parse(data.deliveryAddressJson) ?? {};
    const address = checkoutDeliveryPlace.shape.address.safeParse({ street, city, ward, wardCode }).data;
    if (!address || address.street.length > 200) return;
    const query = new URLSearchParams({ text: address.street, wardCode: address.wardCode });
    const result = readDeliveryAddressLookup("suggest", await send(`/delivery-addresses/suggestions?${query}`));
    if (result.result !== "suggestions") return;
    const normalized = (text: string) => text.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
    const exact = result.items.filter(({ display }) => normalized(display.split(",")[0]) === normalized(address.street));
    if (exact.length !== 1) return;
    const place = readReviewedDeliveryPlace(await send(`/delivery-addresses/places/${encodeURIComponent(exact[0].refId)}`));
    if (place?.address.wardCode === address.wardCode && normalized(place.address.street) === normalized(address.street)) return place.address;
  }

  async function readProgress() {
    const { data } = deliveryAppointmentProgress.parse(await call("/handover"));
    if (data.status !== data.handoverStatus) throw new Error("Mismatched handover status");
    return data;
  }

  function unavailableBooking(date: string | null, window?: object, locked = false, timeWindow?: string | null) {
    return input ? respond({ error: dateUnavailable }, 409) : respond({ date, booking: null, window, timeWindow: timeWindow ?? undefined, ...(locked && { scheduleLocked: true }) });
  }

  const windowProof = (appointmentId: string, noticeId: string) => createHmac("sha256", secret).update(JSON.stringify([
    "delivery-window:v2", scope, credential, orderId, appointmentId, noticeId,
  ])).digest();

  let sent = false;
  try {
    if (windowInput) {
      const { expectedAppointmentId, expectedNoticeId, snapshot, requestId, response } = windowInput;
      if (!timingSafeEqual(Buffer.from(snapshot, "hex"), windowProof(expectedAppointmentId, expectedNoticeId))) {
        return respond({ error: windowChanged, code: "WINDOW_NOTICE_CHANGED" }, 409);
      }
      // The Gateway checks both IDs in the write transaction. A decline can remove the booking before an exact replay.
      sent = true;
      const { data: receipt } = deliveryWindowReceipt.parse(await call("/delivery-appointment/window-response",
        { expectedAppointmentId, expectedNoticeId, requestId, response }, "POST"));
      if (receipt.appointmentId !== expectedAppointmentId || receipt.windowNoticeId !== expectedNoticeId ||
        receipt.requestId !== requestId || receipt.response !== response) {
        return respond({ error: windowUnconfirmed }, 502);
      }
      const { windowNoticeId, respondedAt, deliveryUnscheduled, declinesRemaining, homeDeliveryClosed: closed } = receipt;
      return respond({ response, windowNoticeId, respondedAt, deliveryUnscheduled, declinesRemaining, homeDeliveryClosed: closed });
    }

    const payload = await call("");
    const detail = readAccountOrderDetail(payload, orderId);
    if (detail?.order.fulfillmentMode !== "DELIVERY") return respond({ error: orderUnavailable }, 404);
    if (scope === "guest") {
      const rings = readOrderRings(payload);
      if (!rings.length || rings.some(({ personalizationPackage }) => personalizationPackage !== "NONE")) {
        return respond({ error: orderUnavailable }, 404);
      }
    }
    if (!["READY_FOR_HANDOVER", "READY_FOR_FULFILLMENT", "WAITING_FOR_RESCHEDULE", "AWAITING_P3"].includes(detail.order.status)) return unavailableBooking(null);

    const progress = await readProgress();
    const current = progress.deliveryAppointment;
    const date = current?.status === "SCHEDULED" ? current.date : null;
    let window: DeliveryAppointmentView["window"];
    if (date && current?.timeWindow && current.windowNoticeId && progress.orderStatus === detail.order.status &&
      progress.status !== "COMPLETED" && progress.status !== "RECOVERY_IN_PROGRESS") {
      const { appointmentId, timeWindow, windowNoticeId } = current;
      const respondBy = new Date(Date.parse(date + "T20:00:00+07:00") - 86_400_000);
      window = { timeWindow, noticeId: windowNoticeId, respondBy: respondBy.toISOString(),
        ...(respondBy.getTime() > Date.now() && { review: {
          appointmentId, snapshot: windowProof(appointmentId, windowNoticeId).toString("hex"),
        } }),
      };
    }

    // MF03: D+1 before 16:00 in Vietnam, D+2 afterwards. A paid reservation
    // remains editable until the route cutoff, independent of its payment hold.
    const dayMs = 86_400_000;
    const now = Date.now();
    const today = new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
    const first = Date.parse(today) + (now < Date.parse(today + "T16:00:00+07:00") ? 1 : 2) * dayMs;
    if (date && Date.parse(date) < first) return unavailableBooking(date, window, true, current?.timeWindow);
    const { deliveryAddress: approved, redeliveryId, redeliveryAmountDue, rebookReason } = progress;
    const freeRebook = Boolean(redeliveryId && rebookReason && (redeliveryAmountDue ?? 0) === 0);
    if (progress.orderStatus !== detail.order.status || progress.status !== "NOT_STARTED" || progress.sessionId ||
        progress.deliveryChange?.status === "PENDING" || (redeliveryId ? !freeRebook : Boolean(redeliveryAmountDue || rebookReason)) ||
        (current && !date)) {
      return unavailableBooking(date, window);
    }
    const slots = progress.availableDeliveryWindows;
    const windows = slots && Object.fromEntries(Object.entries(slots).map(([day, options]) =>
      [day, options.filter(option => day !== date || option !== current?.timeWindow)]));
    const dates = [...new Set(progress.availableDeliveryDates)]
      .filter(day => first <= Date.parse(day) && Date.parse(day) < first + 30 * dayMs)
      .filter(day => windows ? windows[day]?.length : day !== date).sort();
    if (!dates.length && !input && !current) return unavailableBooking(date, window);
    const point = current ?? (redeliveryId || progress.deliveryChange?.status === "APPROVED" ? approved : await readOriginalPin(payload));
    if (
        !point || (point.latitude === 0 && point.longitude === 0) ||
        (approved && (approved.latitude !== point.latitude || approved.longitude !== point.longitude))) {
      return unavailableBooking(date, window);
    }

    const nextPayment = detail.nextPayment;
    const due = nextPayment.state === "ready" ? nextPayment.value.amountDue : 0;
    const holdForPayment = nextPayment.state === "ready" && due > 0 && nextPayment.value.stage === "FINAL_P3";
    if (nextPayment.state === "unavailable" || (due > 0 && !holdForPayment) ||
        (holdForPayment && current && Date.parse(current.paymentDeadlineAt) <= now)) {
      return unavailableBooking(date, window);
    }
    if (!holdForPayment) {
      try {
        const invoice = deliverySettlement.parse(await call("/invoice")).data;
        if (invoice.orderId !== orderId || invoice.orderNo !== detail.order.orderNo ||
            invoice.remainingAmount !== 0 || invoice.totalPaidAmount < Math.round(invoice.totalAmount)) {
          return unavailableBooking(date, window);
        }
      } catch (error) {
        if (error instanceof GuestOrderUpstreamError && error.status === 404) return unavailableBooking(date, window);
        if (!input && window && !(error instanceof GuestOrderUpstreamError && error.status === 401)) return unavailableBooking(date, window);
        throw error;
      }
    }

    const { latitude, longitude } = point;
    const expected = current?.appointmentId ?? null;
    const proof = (appointmentId: string | null) => createHmac("sha256", secret).update(JSON.stringify([
      "delivery-appointment:v2", scope, credential, orderId, appointmentId, latitude, longitude,
      redeliveryId, redeliveryAmountDue ?? 0, rebookReason,
    ])).digest();
    if (!input) return respond({ date, timeWindow: current?.timeWindow, ...(holdForPayment && current && { payBy: current.paymentDeadlineAt }), booking: dates.length ? {
      dates, windows, expectedAppointmentId: expected, snapshot: proof(expected).toString("hex"),
      ...(freeRebook && { freeRebook: true }), ...(holdForPayment && { holdForPayment: true }),
    } : null, window });

    const { expectedAppointmentId, requestId } = input;
    if (!timingSafeEqual(Buffer.from(input.snapshot, "hex"), proof(expectedAppointmentId))) return respond({ error: dateUnavailable }, 409);
    // A retry may find its new appointment already active. The original appointment ID then permits only an exact BE replay.
    if (expected === expectedAppointmentId ? !dates.includes(input.date) : date !== input.date) return respond({ error: dateUnavailable }, 409);
    if (expected === expectedAppointmentId &&
        (windows ? !input.timeWindow || !windows[input.date]?.includes(input.timeWindow) : input.timeWindow !== undefined)) {
      return respond({ error: dateUnavailable }, 409);
    }
    sent = true;
    const { data: receipt } = deliveryAppointmentReceipt.parse(await call("/delivery-appointment", {
      date: input.date, ...(input.timeWindow && { timeWindow: input.timeWindow }), ...(expectedAppointmentId && { expectedAppointmentId }), expectedRedeliveryId: redeliveryId ?? "none",
      requestId, latitude, longitude,
    }));
    if (receipt.appointmentId === expectedAppointmentId || receipt.status !== "SCHEDULED" || receipt.date !== input.date ||
        (input.timeWindow && receipt.timeWindow !== input.timeWindow) || receipt.latitude !== latitude || receipt.longitude !== longitude) return respond({ error: unknown, uncertain: true }, 502);
    const latest = await readProgress();
    const active = latest.deliveryAppointment;
    if (latest.orderStatus !== detail.order.status || latest.redeliveryId !== redeliveryId ||
        (redeliveryId && ((latest.redeliveryAmountDue ?? 0) !== (redeliveryAmountDue ?? 0) || latest.rebookReason !== rebookReason)) ||
        active?.appointmentId !== receipt.appointmentId || active.date !== receipt.date || active.paymentDeadlineAt !== receipt.paymentDeadlineAt ||
        (input.timeWindow && active.timeWindow !== input.timeWindow) || active.status !== "SCHEDULED" || active.latitude !== latitude || active.longitude !== longitude) {
      return respond({ error: unknown, uncertain: true }, 502);
    }
    return respond({ date: active.date, timeWindow: active.timeWindow, ...(holdForPayment && { payBy: active.paymentDeadlineAt }) });
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    const code = error instanceof GuestOrderUpstreamError ? error.code : undefined;
    if (status === 401) return respond({ error: auth }, 401);
    if (status === 403 || status === 404) return respond({ error: orderUnavailable }, 404);
    if (status === 429) return respond({ error: "Wait before checking delivery dates again." }, 429);
    if (status === 409 && code === "DELIVERY_DECLINE_LIMIT_REACHED") return respond({ error: homeDeliveryClosed, code }, 409);
    if (status === 409 && responding) return respond({ error: windowChanged, code: "WINDOW_NOTICE_CHANGED" }, 409);
    if (status && [400, 409, 422].includes(status)) return respond({ error: responding ? windowChanged : dateUnavailable }, 409);
    if (responding) return respond({ error: sent ? windowUnconfirmed : unavailable }, 502);
    return sent ? respond({ error: unknown, uncertain: true }, 502) : respond({ error: unavailable }, 502);
  }
}
