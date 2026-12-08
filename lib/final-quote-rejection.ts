import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
export const finalQuoteRejectionReason = z.string().trim().min(1).max(1000);
export const finalQuoteRejectionReview = z.string().regex(/^[a-f0-9]{64}$/);
export const finalQuoteRejectionInput = z.strictObject({
  orderId: id, quoteId: id, quoteVersion: z.int().min(1).max(2147483647),
  snapshot: finalQuoteRejectionReview, reason: finalQuoteRejectionReason,
});
export const finalQuoteRejectionDetails = z.object({
  reason: finalQuoteRejectionReason, rejectedAt: z.iso.datetime({ offset: true }),
});
export const finalQuoteRejectionReceipt = finalQuoteRejectionDetails.extend({ orderId: id, quoteId: id });
