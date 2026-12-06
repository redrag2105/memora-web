import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readOrderRings, orderCancellationStatusSchema } from "../../lib/account-orders.ts";
import {
  cancellationReason, cancellationRequestInput, cancellationReviewQuery, postLockCancellationOrderStatus,
} from "../../lib/order-cancellation.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import type { AccountConfig } from "./config.ts";

type Credentials = { Authorization: string } | { "X-Guest-Access": string };
type Access = { enabled: boolean; credentials?: Credentials; expiresAt?: number };
type Read = (path: string, body?: { reason: string }) => Promise<unknown>;

const id = z.uuid();
const orderPath = (orderId: string) => `/orders/${orderId}`;
const statusRecord = orderCancellationStatusSchema.extend({
  requestId: id, orderStatus: z.string().min(1).max(120), reason: cancellationReason,
  decidedAt: orderCancellationStatusSchema.shape.decidedAt.nullish(),
});
const orderRecord = z.object({ statusCode: z.literal(200), data: z.object({ cancellationRequest: statusRecord.nullish() }) });
const requestReceipt = z.object({ statusCode: z.literal(200), data: statusRecord });
const lockRecord = z.object({
  statusCode: z.literal(200),
  data: z.object({
    orderId: id, lockId: id, lockVersion: z.int().positive(), status: z.literal("ACTIVE"),
    lockedAt: z.iso.datetime({ offset: true }), finalConfirmationId: id, quoteId: id,
    items: z.array(z.object({ ringItemId: id, ringItemVersionId: id })).min(1).max(2),
  }),
});
const handoverRecord = z.object({
  statusCode: z.literal(200),
  data: z.object({
    status: z.enum(["NOT_STARTED", "CREATED", "VERIFIED", "EXPIRED"]),
    orderStatus: postLockCancellationOrderStatus, handoverStatus: z.string(),
    handoverId: z.never().optional(), completedAt: z.never().optional(), sessionId: id.optional(),
  }).refine(({ orderStatus, handoverStatus, status, sessionId }) =>
    Boolean(orderStatus) && handoverStatus === status && (status === "NOT_STARTED" ? !sessionId : Boolean(sessionId))),
});

const unavailable = "Cancellation requests are temporarily unavailable.";
const stale = "This order changed. Review its current cancellation options.";
const uncertain = "We could not verify the request. Reopen this order to check its cancellation status.";
const forbidden = "This request could not be verified.";

class UpstreamError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function readOrder(payload: unknown, orderId: string) {
  const parsed = orderRecord.safeParse(payload).data;
  const detail = parsed && readAccountOrderDetail(payload, orderId);
  const latest = parsed?.data.cancellationRequest;
  if (!detail || (latest && !detail.cancellation)) return null;
  return { ...detail, latest };
}

async function review(read: Read, orderId: string, secret: Buffer, credentials: Credentials) {
  const path = orderPath(orderId);
  const payload = await read(path);
  const current = readOrder(payload, orderId);
  if (!current || !postLockCancellationOrderStatus.safeParse(current.order.status).success ||
      (current.latest && current.latest.status !== "REJECTED") ||
      !["PICKUP", "DELIVERY"].includes(current.order.fulfillmentMode ?? "")) return null;
  const rings = readOrderRings(payload);
  if (!rings.length || rings.some((ring) => ring.personalizationPackage !== "NONE")) return null;

  // PRODU-001 verifies the owned Final Confirmation. FULFI-005's handoverStatus
  // arrived with the independent command, and later added home-delivery proof.
  const [production, receiving] = await Promise.all([read(`${path}/production-lock`), read(`${path}/handover`)]);
  const lock = lockRecord.safeParse(production).data?.data;
  const handover = handoverRecord.safeParse(receiving).data?.data;
  if (!lock || lock.orderId !== orderId || Date.parse(lock.lockedAt) < Date.parse(current.order.createdAt) ||
      !handover || handover.orderStatus !== current.order.status || lock.items.length !== rings.length ||
      !rings.every((ring) => lock.items.some((item) => item.ringItemId === ring.id && item.ringItemVersionId === ring.currentVersionId))) return null;

  const snapshot = createHmac("sha256", secret).update(JSON.stringify({
    action: "owned-post-lock-cancellation-v1", credentials, order: current.order, previous: current.latest?.requestId,
    lock: [lock.lockId, lock.lockVersion, lock.lockedAt, lock.finalConfirmationId, lock.quoteId],
    rings: rings.map(({ id, currentVersionId }) => [id, currentVersionId]),
    handover: [handover.status, handover.sessionId],
  })).digest("hex");
  return { snapshot, previousRequestId: current.latest?.requestId };
}

export async function cancellationRoute(request: Request, config: AccountConfig | null, access: Access, upstream = fetch) {
  const url = new URL(request.url);
  const post = request.method === "POST";
  if (!access.enabled || !config) return post ? json({ error: unavailable }, 404) : json({ review: null });
  if (post && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return json({ error: forbidden }, 403);
  }
  const { baseUrl, secret } = config;
  const { credentials, expiresAt } = access;
  if (!credentials || !expiresAt || expiresAt <= Date.now()) {
    return json({ error: "Renew access to this order before requesting cancellation." }, 401);
  }

  function open(timeout: number): Read {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
    return async (path, body) => {
      signal.throwIfAborted();
      if (!expiresAt || expiresAt <= Date.now()) throw new UpstreamError(401);
      const response = await upstream(baseUrl + path, {
        cache: "no-store", credentials: "omit", redirect: "error", signal,
        headers: { ...credentials, Accept: "application/json", ...(body && { "Content-Type": "application/json" }) },
        ...(body && { method: "POST", body: JSON.stringify(body) }),
      });
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        throw new UpstreamError(response.status);
      }
      return response.json();
    };
  }

  if (!post) {
    const selection = cancellationReviewQuery.safeParse(Object.fromEntries(url.searchParams)).data;
    if (!selection || url.searchParams.size !== 1) return json({ error: "Choose a valid order." }, 400);
    try {
      return json({ review: (await review(open(10000), selection.order, secret, credentials))?.snapshot ?? null });
    } catch (error) {
      if (error instanceof UpstreamError && [401, 429].includes(error.status)) return json({ error: unavailable }, error.status);
      return json({ review: null });
    }
  }

  const input = cancellationRequestInput.safeParse(await readGuestOrdersBody(request, 8192)).data;
  if (!input) return json({ error: "Provide a cancellation reason of up to 1,000 characters." }, 400);
  const { orderId, reason, snapshot } = input;
  const read = open(12000);
  let current: Awaited<ReturnType<typeof review>>;
  try {
    current = await review(read, orderId, secret, credentials);
  } catch (error) {
    const status = error instanceof UpstreamError ? error.status : 503;
    if ([401, 429].includes(status)) return json({ error: unavailable }, status);
    if ([403, 404].includes(status)) return json({ error: stale }, 409);
    return json({ error: unavailable }, 503);
  }
  if (!current || !timingSafeEqual(Buffer.from(snapshot), Buffer.from(current.snapshot))) return json({ error: stale }, 409);

  let receiptId: string | undefined;
  let writeStatus: number | undefined;
  try {
    const receipt = requestReceipt.safeParse(await read(`${orderPath(orderId)}/cancel-requests`, { reason })).data?.data;
    if (receipt?.reason === reason && receipt.requestId !== current.previousRequestId) receiptId = receipt.requestId;
    else if (receipt) return json({ error: stale }, 409);
  } catch (error) {
    if (error instanceof UpstreamError) writeStatus = error.status;
  }
  if (writeStatus && [401, 403, 404, 429].includes(writeStatus)) {
    return writeStatus === 401 || writeStatus === 429 ? json({ error: unavailable }, writeStatus) : json({ error: stale }, 409);
  }
  try {
    const latest = readOrder(await open(6000)(orderPath(orderId)), orderId);
    if (latest?.cancellation && latest.latest?.reason === reason && latest.latest.requestId !== current.previousRequestId &&
        (!receiptId || receiptId === latest.latest.requestId)) return json({ orderId, cancellation: latest.cancellation });
  } catch {
    return json({ error: uncertain }, 502);
  }
  return writeStatus && [400, 409, 422].includes(writeStatus) ? json({ error: stale }, 409) : json({ error: uncertain }, 502);
}
