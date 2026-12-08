import { z } from "zod";

export function canReviewDirectCancellation(status: string, audience: "account" | "guest") {
  return status === "PENDING_FINAL_QUOTE" || (status === "AWAITING_P1" && audience === "account");
}
const orderId = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);

export const directCancellationQuery = z.strictObject({ order: orderId });
export const directCancellationInput = z.strictObject({ orderId, snapshot, confirmed: z.literal(true) });
export const directCancellationReview = z.object({ review: snapshot.nullable() });
export const directCancellationResult = z.object({ orderId, status: z.literal("CANCELLED") });
