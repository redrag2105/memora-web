import { z } from "zod";
import { orderCancellationStatusSchema } from "./account-orders.ts";

export const postLockCancellationOrderStatus = z.enum(["PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "READY_FOR_HANDOVER"]);
export const paidPreLockCancellationStatus = z.enum([
  "AWAITING_P1", "DESIGN_IN_PROGRESS", "PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION", "AWAITING_P2",
]);
const orderId = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
export const cancellationReviewQuery = z.strictObject({ order: orderId });
const refundDestination = z.object({
  sourceTransactionId: z.uuid(), paymentStage: z.string(), amount: z.number().nonnegative(), currency: z.literal("VND"),
  bankName: z.string().max(180).optional(), accountLast4: z.string().regex(/^\d{4}$/).optional(),
});
export const cancellationRefundChoices = z.object({
  selectionRequired: z.boolean(), destinations: z.array(refundDestination).max(100),
});
export const cancellationReviewResponse = z.object({ review: snapshot.nullable(), preLock: z.boolean().optional(),
  refundChoices: cancellationRefundChoices.optional(),
});
export const cancellationReason = z.string().trim().min(1).max(1000);
export const cancellationRequestInput = z.strictObject({ orderId, snapshot, reason: cancellationReason,
  refundDestinationTransactionId: z.uuid().optional(),
});
export const cancellationCommandResponse = z.object({ orderId, cancellation: orderCancellationStatusSchema });
