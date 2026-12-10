import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readOrderPayments, readOrderRings } from "../../lib/account-orders.ts";
import {
  canReviewDirectCancellation, directCancellationInput, directCancellationQuery, directCancellationResult,
} from "../../lib/pre-production-cancellation.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import type { AccountConfig } from "./config.ts";

const unavailable = "Cancellation is temporarily unavailable.";
const changed = "This order changed or can no longer be cancelled here. Refresh the order.";
const uncertain = "We could not confirm the cancellation. Check the latest order status before trying again.";
const cancellationReceipt = z.object({ statusCode: z.literal(200), data: directCancellationResult });
const noCancellationRequest = z.object({ data: z.object({ cancellationRequest: z.null().optional() }) });
type Access = { headers: { Authorization: string }; expiresAt: number } |
  { headers: { "X-Guest-Access": string }; expiresAt: number; identityId: string };

class OrderReadError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function preProductionCancellation(request: Request, config: AccountConfig | null, audience: "account" | "guest", access?: Access) {
  if (!config) return json({ error: unavailable }, 404);
  const post = request.method === "POST";
  const url = new URL(request.url);
  if (post && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return json({ error: "This request could not be verified." }, 403);
  }
  const signIn = audience === "guest" ? "Verify your email again to manage this order." : "Sign in to manage this order.";
  if (!access || access.expiresAt <= Date.now()) return json({ error: signIn }, 401);
  const query = !post && url.searchParams.size === 1 ? directCancellationQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const input = post ? directCancellationInput.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  const orderId = input?.orderId ?? query?.order;
  if (!orderId) return json({ error: "Choose an order and confirm the cancellation." }, 400);
  const { baseUrl, secret } = config;
  const { headers, expiresAt } = access;
  const path = `/orders/${orderId}`;

  function open(timeout: number) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
    return async (suffix = "", write = false) => {
      signal.throwIfAborted();
      if (expiresAt <= Date.now()) throw new OrderReadError(401);
      const response = await fetchFromGateway(`${baseUrl}${path}${suffix}`, {
        headers: { Accept: "application/json", ...headers, ...(write && { "Content-Type": "application/json" }) },
        ...(write && { method: "POST", body: "{}" }),
        cache: "no-store", credentials: "omit", redirect: "error", signal,
      });
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        throw new OrderReadError(response.status);
      }
      return response.json() as Promise<unknown>;
    };
  }

  const read = open(10_000);
  let snapshot: string;
  try {
    const payload = await read();
    const detail = readAccountOrderDetail(payload, orderId);
    const status = detail?.order.status;
    if (!detail || !status || !canReviewDirectCancellation(status, audience) || !noCancellationRequest.safeParse(payload).success) {
      return post ? json({ error: changed }, 409) : json({ review: null });
    }
    const rings = readOrderRings(payload);
    const knownPackages = rings.length > 0 && rings.every(({ personalizationPackage }) => personalizationPackage !== undefined);
    const hasPersonalizedRing = rings.some(({ personalizationPackage }) => personalizationPackage === "FINGERPRINT" ||
      personalizationPackage === "SOUNDWAVE");
    if (!knownPackages || hasPersonalizedRing !== (status === "AWAITING_P1")) {
      return post ? json({ error: changed }, 409) : json({ review: null });
    }
    const payments = readOrderPayments(await read("/payments"), orderId);
    if (payments.some(({ transactionType, status }) => transactionType === "PAYMENT" && ["PENDING", "SUCCEEDED"].includes(status))) {
      return post ? json({ error: changed }, 409) : json({ review: null });
    }
    snapshot = createHmac("sha256", secret).update(JSON.stringify([
      "pre-production-order-cancellation", audience, headers, "identityId" in access ? access.identityId : undefined, detail.order, rings,
    ])).digest("hex");
  } catch (error) {
    if (error instanceof OrderReadError && error.status === 401) return json({ error: signIn }, 401);
    if (error instanceof OrderReadError && [403, 404].includes(error.status)) return post ? json({ error: changed }, 409) : json({ review: null });
    return json({ error: unavailable }, 502);
  }
  if (!input) return json({ review: snapshot });
  if (!timingSafeEqual(Buffer.from(snapshot, "hex"), Buffer.from(input.snapshot, "hex"))) return json({ error: changed }, 409);

  let status: number | undefined;
  try {
    const receipt = cancellationReceipt.parse(await read("/cancel", true)).data;
    if (receipt.orderId !== orderId) return json({ error: uncertain }, 502);
  } catch (error) {
    if (error instanceof OrderReadError) status = error.status;
  }
  if (status === 401) return json({ error: signIn }, 401);
  if (status === 403) return json({ error: "You cannot cancel this order here." }, 403);
  if (status === 429) return json({ error: "Wait before checking cancellation again." }, 429);
  try {
    const latest = readAccountOrderDetail(await open(6000)(), orderId);
    if (latest?.order.status === "CANCELLED") return json({ orderId, status: "CANCELLED" });
  } catch {
    return json({ error: uncertain }, 502);
  }
  return status && [400, 404, 409, 422].includes(status) ? json({ error: changed }, 409) : json({ error: uncertain }, 502);
}
