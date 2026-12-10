import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  accountPickupProgressSchema, pickupAppointmentInput, pickupAppointmentResponse,
  readAccountOrderDetail, readOrderPickupProgress, readOrderRings,
} from "../../lib/account-orders.ts";
import { readGuestOrder } from "../../lib/guest-orders.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import type { AccountConfig } from "./config.ts";

type Credentials = { Authorization: string } | { "X-Guest-Access": string };
type Access = { credentials: Credentials; expiresAt: number };
type Progress = ReturnType<typeof readOrderPickupProgress>;

const storeDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const unavailable = "Pickup scheduling is temporarily unavailable. Check the Store handover status again.";
const stale = "The pickup options changed. Refresh Store handover status before choosing a date.";
const uncertain = "We could not confirm the pickup date. Refresh Store handover status before trying again.";

export function pickupBookingFields(progress: Progress, orderId: string, secret: Buffer, credentials: Credentials) {
  if (!progress.bookingDates) return {};
  const today = storeDay.format(new Date());
  if (progress.scheduledDate && progress.scheduledDate <= today) return { staffRescheduleRequired: true as const };
  const dates = [...new Set(progress.bookingDates)]
    .filter((day) => day >= today && day !== progress.scheduledDate).sort();
  if (!dates.length) return {};

  // Bind the active appointment (including an empty slot) to this order and session.
  const snapshot = createHmac("sha256", secret).update(JSON.stringify([
    "store-pickup-appointment-v1", credentials, orderId, progress.appointmentId ?? null, progress.scheduledDate ?? null,
  ])).digest("hex");
  return { booking: { dates, snapshot } };
}

class PickupUpstreamError extends Error {
  readonly status: number;
  readonly holiday: boolean;

  constructor(status: number, holiday = false) {
    super(unavailable);
    this.status = status;
    this.holiday = holiday;
  }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function pickupAppointmentRoute(request: Request, config: AccountConfig | null, access?: Access) {
  if (!config) return json({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return json({ error: "This pickup request could not be verified." }, 403);
  }
  const accessNeeded = "Renew access to this order to change the pickup date.";
  if (!access || access.expiresAt <= Date.now()) return json({ error: accessNeeded }, 401);
  const { baseUrl, secret } = config;
  const { credentials, expiresAt } = access;
  const input = pickupAppointmentInput.safeParse(await readGuestOrdersBody(request, 1024)).data;
  if (!input) return json({ error: "Choose a valid pickup date for this order." }, 400);
  const { orderId, date, snapshot } = input;
  const path = `/orders/${orderId}`;

  function open(timeout: number) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
    return async (record: string, body?: { date: string; expectedAppointmentId: string | null }) => {
      signal.throwIfAborted();
      if (expiresAt <= Date.now()) throw new PickupUpstreamError(401);
      const response = await fetchFromGateway(baseUrl + record, {
        cache: "no-store", credentials: "omit", redirect: "error", signal,
        headers: { ...credentials, Accept: "application/json", ...(body && { "Content-Type": "application/json" }) },
        ...(body && { method: "PUT", body: JSON.stringify(body) }),
      });
      if (response.status !== 200) {
        const rejectedDate = body && response.status === 400 ? await response.json().catch(() => null) : null;
        if (!response.bodyUsed) void response.body?.cancel().catch(() => undefined);
        throw new PickupUpstreamError(response.status, rejectedDate?.message === "PICKUP_DATE_NOT_AVAILABLE");
      }
      return response.json();
    };
  }

  async function readCurrent(read: ReturnType<typeof open>) {
    const payload = await read(path);
    const guest = "X-Guest-Access" in credentials;
    const detail = guest ? readGuestOrder(payload, orderId) : readAccountOrderDetail(payload, orderId);
    if (!detail || detail.order.fulfillmentMode !== "PICKUP") throw new PickupUpstreamError(404);
    if (!guest) {
      const rings = readOrderRings(payload);
      if (!rings.length || rings.some(({ personalizationPackage }) => !personalizationPackage)) {
        throw new PickupUpstreamError(404);
      }
    }
    if (detail.order.status !== "READY_FOR_HANDOVER") return null;
    return readOrderPickupProgress(await read(`${path}/handover`), detail.order.status);
  }

  function readError(error: unknown) {
    const status = error instanceof PickupUpstreamError ? error.status : 502;
    if (status === 401) return json({ error: accessNeeded }, 401);
    if (status === 403 || status === 404) return json({ error: "Pickup scheduling is unavailable for this order." }, 404);
    if (status === 429) return json({ error: "Too many requests. Refresh Store handover status in a moment." }, 429);
    return json({ error: unavailable }, 502);
  }

  let expectedAppointmentId: string | null;
  try {
    const current = await readCurrent(open(10_000));
    if (!current) return json({ error: stale }, 409);
    const { booking } = pickupBookingFields(current, orderId, secret, credentials);
    if (!booking || !booking.dates.includes(date) ||
      !timingSafeEqual(Buffer.from(snapshot, "hex"), Buffer.from(booking.snapshot, "hex"))) return json({ error: stale }, 409);
    expectedAppointmentId = current.appointmentId ?? null;
  } catch (error) {
    return readError(error);
  }

  let receipt: ReturnType<typeof pickupAppointmentResponse.parse>["data"] | undefined;
  try {
    const result = await open(10_000)(`${path}/pickup-appointment`, { date, expectedAppointmentId });
    receipt = pickupAppointmentResponse.safeParse(result).data?.data;
  } catch (error) {
    if (error instanceof PickupUpstreamError) {
      if (error.holiday) return json({ code: "PICKUP_DATE_NOT_AVAILABLE",
        error: "The Store is closed on that holiday. Refresh the available dates to choose another day." }, 409);
      if ([400, 409, 422].includes(error.status)) return json({ error: stale }, 409);
      if ([401, 403, 404, 429].includes(error.status)) return readError(error);
    }
  }

  // Even an interrupted response can have committed. Read the order again without repeating the write.
  try {
    const latest = await readCurrent(open(6_000));
    if (latest?.appointmentId && latest.appointmentId !== expectedAppointmentId && latest.scheduledDate === date &&
      (!receipt || (receipt.appointmentId === latest.appointmentId && receipt.date === date))) {
      return json(accountPickupProgressSchema.parse({
        ...latest, ...pickupBookingFields(latest, orderId, secret, credentials),
      }));
    }
  } catch {
    // The customer must check current status before changing another date.
  }
  return json({ code: "PICKUP_UNCONFIRMED", error: uncertain }, 502);
}
