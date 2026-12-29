import { z } from "zod";

export const productionAuthorizationStatus = z.enum([
  "AWAITING_FINAL_CONFIRMATION", "PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "IN_TRANSIT", "OUT_FOR_DELIVERY", "READY_FOR_FULFILLMENT", "READY_FOR_PICKUP", "READY_FOR_HANDOVER", "COMPLETED",
]);
export const productionAuthorizationUnavailable = "Production authorization is unavailable. Check the order again.";

export const activeProductionLock = z.object({
  statusCode: z.literal(200),
  data: z.object({
    orderId: z.uuid(), lockId: z.uuid(), lockVersion: z.int().positive(), status: z.literal("ACTIVE"),
    lockedAt: z.iso.datetime({ offset: true }), finalConfirmationId: z.uuid().optional(), quoteId: z.uuid().optional(),
    items: z.array(z.object({ ringItemId: z.uuid(), ringItemVersionId: z.uuid() })).min(1),
  }),
});

const lockedRing = z.object({
  itemNo: z.int().min(1), templateName: z.string().min(1).max(500), versionNo: z.int().positive(),
});
const lockedProductionView = z.object({
  orderId: z.uuid(), lockedAt: activeProductionLock.shape.data.shape.lockedAt, rings: z.array(lockedRing).min(1),
});
const notLockedResult = z.object({
  statusCode: z.literal(200),
  data: z.object({ orderId: z.uuid(), status: z.literal("NOT_LOCKED"), finalConfirmationId: z.uuid(), quoteId: z.uuid(),
    items: z.tuple([]), blockedReason: z.enum(["CONFLICT", "RETRYING"]) }),
});
const pendingProductionView = notLockedResult.shape.data.pick({ orderId: true, status: true, blockedReason: true })
  .extend({ blockedCode: z.literal("STOCK_UNAVAILABLE").optional() });
const absentProductionView = z.object({ orderId: z.uuid(), status: z.literal("NO_LOCK_RECORDED") });
export const orderProductionView = z.union([lockedProductionView, pendingProductionView, absentProductionView]);
export type OrderProductionView = z.infer<typeof orderProductionView>;

export function readOrderProductionView(payload: unknown, order: { id: string; status: string; createdAt: string }, rings: readonly (
  z.infer<typeof lockedRing> & { id: string; currentVersionId: string }
)[]) {
  const pending = notLockedResult.safeParse(payload).data?.data;
  if (pending) {
    if (pending.orderId !== order.id || order.status !== "AWAITING_FINAL_CONFIRMATION") return null;
    const code = z.object({ data: z.object({ blockedCode: z.literal("STOCK_UNAVAILABLE") }) }).safeParse(payload).data?.data.blockedCode;
    return pendingProductionView.parse({ ...pending, ...(pending.blockedReason === "CONFLICT" && code && { blockedCode: code }) });
  }
  const lock = activeProductionLock.safeParse(payload).data?.data;
  if (!lock || lock.orderId !== order.id || Date.parse(lock.lockedAt) < Date.parse(order.createdAt) ||
      lock.items.length !== rings.length ||
      !rings.every(({ id, currentVersionId }) =>
        lock.items.some(({ ringItemId, ringItemVersionId }) => ringItemId === id && ringItemVersionId === currentVersionId))) {
    return null;
  }
  return lockedProductionView.parse({
    orderId: order.id, lockedAt: lock.lockedAt,
    rings: rings.map(({ itemNo, templateName, versionNo }) => ({ itemNo, templateName, versionNo })),
  });
}
