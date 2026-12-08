import { z } from "zod";
import { accountQuoteDetailSchema } from "./account-order-quote.ts";
import { finalQuoteRejectionReview } from "./final-quote-rejection.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[0-9a-f]{64}$/);
const date = z.iso.datetime({ offset: true });
const text = z.string().trim().min(1).max(500);
export const finalQuoteAwaitingConfirmation = "AWAITING_FINAL_CONFIRMATION";
export const finalQuoteAwaitingP1 = "AWAITING_P1";
export const finalQuoteAwaitingP2 = "AWAITING_P2";
export const finalQuoteOrderStatusSchema = z.enum([
  finalQuoteAwaitingConfirmation, finalQuoteAwaitingP1, finalQuoteAwaitingP2, "PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "READY_FOR_HANDOVER", "COMPLETED",
]);
export const finalQuotePackageSchema = z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]);

export const finalQuoteFulfillmentSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("PICKUP") }),
  z.object({ mode: z.literal("DELIVERY"), address: z.array(text).min(2).max(4) }),
]);
export const finalQuoteConfigurationSchema = z.object({
  itemNo: z.int().min(1).max(2), versionNo: z.int().positive(), templateName: text, materialName: text,
  targetSize: z.number().positive(), memoryEnabled: z.boolean().default(false),
  personalizationPackage: finalQuotePackageSchema.optional(),
  gemstones: z.array(z.object({ slotNumber: z.int().nonnegative(), name: text })).max(20).optional(),
});
export const finalQuoteReviewSchema = z.object({
  snapshot, rings: z.array(finalQuoteConfigurationSchema).min(1).max(2), fulfillment: finalQuoteFulfillmentSchema,
});
export const finalQuoteConfirmationInput = z.strictObject({
  orderId: id, quoteId: id, quoteVersion: z.int().min(1).max(2147483647), snapshot, acknowledged: z.literal(true),
  retryConfirmationId: id.optional(),
});
export const finalQuoteReceiptSchema = z.object({
  confirmationId: id, orderId: id, quoteId: id, confirmedAt: date, orderStatus: finalQuoteOrderStatusSchema,
});
export const accountFinalQuoteDetailSchema = accountQuoteDetailSchema.extend({
  review: finalQuoteReviewSchema.optional(),
  confirmation: finalQuoteReceiptSchema.extend({ snapshot }).optional(),
  rejectionReview: finalQuoteRejectionReview.optional(),
});
