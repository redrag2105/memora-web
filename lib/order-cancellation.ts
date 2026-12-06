import { z } from "zod";
import { orderCancellationStatusSchema } from "./account-orders.ts";

export const postLockCancellationOrderStatus = z.enum(["PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "READY_FOR_HANDOVER"]);
const orderId = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
export const cancellationReviewQuery = z.strictObject({ order: orderId });
export const cancellationReviewResponse = z.object({ review: snapshot.nullable() });
export const cancellationReason = z.string().trim().min(1).max(1000);
export const cancellationRequestInput = z.strictObject({ orderId, snapshot, reason: cancellationReason });
export const cancellationCommandResponse = z.object({ orderId, cancellation: orderCancellationStatusSchema });
