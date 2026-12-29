import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  deliveryChallengeReceipt, deliveryProgress, deliveryQrInput, deliveryReplacementReceipt, deliverySession, orderForDeliveryQr,
} from "../../lib/delivery-qr.ts";
import { readOrderPickupProgress } from "../../lib/account-orders.ts";
import { pickupStoreDay } from "../../lib/pickup-order-qr.ts";
import { guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "The delivery QR is currently unavailable.";
const deliveryChanged = "The delivery session changed. Check the latest delivery QR.";
const uncertain = "We could not confirm the replacement. Retry this verification or check the latest delivery QR.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

class UpstreamError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function challengeSignature(secret: Buffer, scope: string, credential: string, orderId: string, sessionId: string, challengeId: string, expires: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["delivery-qr:v1", scope, credential, orderId, sessionId, challengeId, expires])).digest();
}

export async function deliveryQrRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" ? guest.credential : null) : account?.accessToken;
  const credentialExpiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const authMessage = scope === "guest" ? "Verify your email again to view this delivery QR." : "Sign in again to view this delivery QR.";
  if (!credential || !credentialExpiresAt || credentialExpiresAt <= Date.now()) return respond({ error: authMessage }, 401);
  const input = deliveryQrInput.safeParse(await readGuestOrdersBody(request, 1024));
  if (!input.success) return respond({ error: "Supply a valid delivery QR request." }, 400);
  const command = input.data;
  const pickup = command.fulfillmentMode === "PICKUP";
  const codeLabel = pickup ? "pickup QR" : "delivery QR";
  const changed = pickup ? "The pickup session changed. Check the latest pickup QR." : deliveryChanged;
  const unavailableMode = `The ${codeLabel} is currently unavailable.`;
  const path = `/orders/${command.orderId}`;
  const handoverPath = `${path}/handover`;
  const replacePath = `${handoverPath}/qr-reissue`;
  const sign = (sessionId: string, challengeId: string, expires: string) =>
    challengeSignature(config.secret, pickup ? `${scope}:pickup` : scope, credential, command.orderId, sessionId, challengeId, expires);
  if (command.action === "replace") {
    const [expires, digest] = command.proof.split(".");
    if (Number(expires) <= Date.now() || !timingSafeEqual(Buffer.from(digest, "hex"), sign(command.sessionId, command.challengeId, expires))) {
      return respond({ error: `Request a new verification code for this ${codeLabel}.` }, 409);
    }
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]);
  const { baseUrl } = config;
  const sessionExpiry = credentialExpiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };
  async function call(relativePath: string, body?: object, status = 200) {
    if (sessionExpiry <= Date.now()) throw new UpstreamError(401);
    const response = await fetchFromGateway(baseUrl + relativePath, {
      method: body ? "POST" : "GET",
      headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }),
        ...authorization },
      body: body && JSON.stringify(body), cache: "no-store", credentials: "omit", redirect: "error", signal,
    });
    if (response.status !== status) {
      void response.body?.cancel().catch(() => undefined);
      throw new UpstreamError(response.ok ? 502 : response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function readProgress() {
    const payload = await call(handoverPath);
    const { data } = deliveryProgress.parse(payload);
    if (data.status !== data.handoverStatus) throw new Error("Unexpected delivery progress");
    const store = pickup ? readOrderPickupProgress(payload, data.orderStatus) : null;
    return {
      ...data,
      appointment: pickup
        ? store?.scheduledDate && store.appointmentId ? { appointmentId: store.appointmentId, date: store.scheduledDate, status: "SCHEDULED" } : undefined
        : data.deliveryAppointment,
    };
  }

  let requestedReplacement = false;
  try {
    const order = orderForDeliveryQr.safeParse(await call(path)).data?.data;
    if (order?.id !== command.orderId || order.fulfillmentMode !== command.fulfillmentMode || (scope === "guest" &&
      (!order.items?.length || order.items.some(({ personalizationPackage }) => personalizationPackage !== "NONE")))) {
      return respond({ error: unavailableMode }, 404);
    }
    if (order.status === "COMPLETED") {
      return command.action === "view" ? respond({ state: "completed" }) : respond({ error: changed }, 409);
    }
    if (!pickup) {
      if (command.action !== "view") return respond({ error: changed }, 409);
      if (!["OUT_FOR_DELIVERY", "IN_TRANSIT"].includes(order.status)) return respond({ state: "waiting", reason: "ORDER_NOT_READY" });
      const current = await readProgress();
      if (current.orderStatus !== order.status || !current.sessionId || current.status !== "CREATED") {
        return respond({ state: "waiting", reason: "SESSION_UNAVAILABLE" });
      }
      const { data: session } = deliverySession.parse(await call(`/fulfillment/handover-sessions/${current.sessionId}`));
      const latest = await readProgress();
      if (session.sessionId !== current.sessionId || latest.sessionId !== current.sessionId ||
          latest.orderStatus !== order.status || latest.status !== "CREATED" || session.status !== "CREATED") {
        return respond({ error: changed }, 409);
      }
      if (!session.deliveryCode || Date.parse(session.expiresAt) <= Date.now()) {
        return respond({ state: "waiting", reason: "SESSION_UNAVAILABLE" });
      }
      return respond({ state: "ready", sessionId: current.sessionId, expiresAt: session.expiresAt,
        qrToken: session.deliveryCode, canReplace: false });
    }
    if (command.action === "replace") {
      requestedReplacement = true;
      // Retry with the same request ID. BE can return its exact prior replacement before consuming OTP.
      const { data } = deliveryReplacementReceipt.parse(await call(replacePath, {
        expectedSessionId: command.sessionId, challengeId: command.challengeId, otp: command.otp, requestId: command.requestId,
      }));
      const current = await readProgress();
      if (data.sessionId === command.sessionId || Date.parse(data.expiresAt) <= Date.now() ||
          current.sessionId !== data.sessionId || !["CREATED", "VERIFIED"].includes(current.status) ||
          (pickup && current.appointment?.date !== pickupStoreDay())) {
        return respond({ error: `Check the latest ${codeLabel}. The session changed after replacement.` }, 409);
      }
      return respond({ state: "replaced" });
    }

    const current = await readProgress();
    if (current.orderStatus !== order.status) return respond({ error: changed }, 409);
    if (current.status === "COMPLETED") return command.action === "view" ? respond({ state: "completed" }) : respond({ error: changed }, 409);
    const appointment = current.appointment;
    const today = pickupStoreDay();
    const eligibleDate = appointment?.status === "SCHEDULED" && (pickup ? appointment.date === today : appointment.date >= today);
    if (order.status !== "READY_FOR_HANDOVER" || !current.sessionId || !["CREATED", "EXPIRED", "VERIFIED"].includes(current.status)) {
      if (command.action !== "view") return respond({ error: changed }, 409);
      if (pickup) return respond({ state: "waiting" });
      const reason = current.status === "RECOVERY_IN_PROGRESS" ? "RECOVERY_IN_PROGRESS"
        : order.status !== "READY_FOR_HANDOVER" ? "ORDER_NOT_READY"
          : !eligibleDate ? "NO_CURRENT_DELIVERY_DATE"
            : current.status === "NOT_STARTED" && !current.sessionId ? "AWAITING_PUBLISHED_TRIP" : "SESSION_UNAVAILABLE";
      return respond({ state: "waiting", reason });
    }
    if (pickup && !eligibleDate) return command.action === "view" ? respond({ state: "waiting" }) : respond({ error: changed }, 409);
    let session: ReturnType<typeof deliverySession.parse>["data"] | undefined;
    if ((command.action === "view" && current.status === "CREATED") || current.status === "VERIFIED") {
      session = deliverySession.parse(await call(`/fulfillment/handover-sessions/${current.sessionId}`)).data;
      if (session.sessionId !== current.sessionId || session.status !== current.status) return respond({ error: changed }, 409);
    }
    const verifiedUntil = Date.parse(session?.verificationExpiresAt ?? "");
    const canReplace = eligibleDate && (current.status !== "VERIFIED" || (!pickup && verifiedUntil <= Date.now()));

    if (command.action === "challenge") {
      if (command.sessionId !== current.sessionId || !canReplace) return respond({ error: changed }, 409);
      const { data } = deliveryChallengeReceipt.parse(await call(`${replacePath}/challenge`, { expectedSessionId: current.sessionId }, 202));
      const expiresAt = Date.now() + data.expiresInSeconds * 1000;
      return respond({ challengeId: data.challengeId, maskedEmail: data.maskedEmail, expiresAt,
        proof: `${expiresAt}.${sign(current.sessionId, data.challengeId, String(expiresAt)).toString("hex")}` }, 202);
    }

    if (current.status === "VERIFIED" && !canReplace) return respond({ state: "verified" });
    if (!session?.qrToken || Date.parse(session.expiresAt) <= Date.now()) {
      return respond({ state: "waiting", ...(canReplace && { sessionId: current.sessionId }) });
    }
    const latest = await readProgress();
    if (latest.status !== "CREATED" || latest.sessionId !== current.sessionId || latest.orderStatus !== order.status ||
      latest.appointment?.appointmentId !== appointment?.appointmentId || latest.appointment?.date !== appointment?.date ||
      Date.parse(session.expiresAt) <= Date.now()) return respond({ error: changed }, 409);
    return respond({ state: "ready", sessionId: session.sessionId, expiresAt: session.expiresAt, qrToken: session.qrToken, canReplace });
  } catch (cause) {
    if (cause instanceof UpstreamError) {
      if (cause.status === 401) return respond({ error: requestedReplacement ? "The verification code or session is no longer valid." : authMessage }, 401);
      if ([404, 409, 422].includes(cause.status)) return respond({ error: changed }, 409);
      if (cause.status === 403) return respond({ error: unavailableMode }, 403);
      if (cause.status === 429) return respond({ error: "Wait before requesting or submitting another verification code." }, 429);
    }
    return respond({ error: requestedReplacement ? (pickup ? "We could not confirm the replacement. Check the latest pickup QR." : uncertain) : unavailableMode }, 502);
  }
}
