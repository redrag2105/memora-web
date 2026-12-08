import { z } from "zod";
import { claimPageNumber, claimStatus } from "./account-claims.ts";
import { payOsCheckoutUrl } from "./pay-os-resume.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const amount = z.int().positive().max(Number.MAX_SAFE_INTEGER);
const expiresAt = z.iso.datetime({ offset: true });
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);

export const claimPaymentQuery = z.strictObject({ claim: id, quote: id });
export const claimPaymentInput = z.strictObject({
  claimId: id, quoteId: id, snapshot, page: claimPageNumber, listStatus: claimStatus.optional(),
});
export const claimPaymentReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  transactionId: id, paymentStage: z.literal("SERVICE_FEE"), status: z.literal("PENDING"),
  currency: z.literal("VND"), amount, amountDue: amount, checkoutUrl: payOsCheckoutUrl, expiresAt,
}) });
export const claimPaymentReview = z.object({ quoteId: id, amount, snapshot });
export const claimPaymentCheckout = z.object({ url: payOsCheckoutUrl, expiresAt });
