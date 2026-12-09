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
export const claimPaymentCheckout = z.object({ url: payOsCheckoutUrl, expiresAt });
const attemptStatus = z.enum(["PENDING", "SUCCEEDED", "FAILED", "EXPIRED", "CANCELLED"]);
const paymentAttempt = z.object({ status: attemptStatus, checkout: claimPaymentCheckout.optional() });
export const claimPaymentReview = z.union([
  z.object({ quoteId: id, amount, snapshot, attempt: paymentAttempt.optional() }),
  z.object({ quoteId: id, amount: z.literal(0), snapshot: z.never().optional(), attempt: paymentAttempt.optional() }),
]);

export function readClaimPaymentAttempt(payload: unknown, quoteId: string, due: number, now = Date.now()) {
  const { data } = z.object({ statusCode: z.literal(200), data: z.object({
    payments: z.array(z.object({ quoteId: z.string(), status: attemptStatus, amount,
      createdAt: expiresAt, expiresAt: expiresAt.optional().catch(undefined), checkoutUrl: payOsCheckoutUrl.optional().catch(undefined),
    })),
  }) }).parse(payload);
  const latest = data.payments.filter((row) => row.quoteId.toLowerCase() === quoteId)
    .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  if (!latest) return;
  const expiry = latest.expiresAt && Date.parse(latest.expiresAt);
  const status = latest.status === "PENDING" && expiry && expiry <= now ? "EXPIRED" : latest.status;
  const checkout = status === "PENDING" && latest.amount === due && latest.checkoutUrl && latest.expiresAt && expiry && expiry > now
    ? { url: latest.checkoutUrl, expiresAt: latest.expiresAt } : undefined;
  return paymentAttempt.parse({ status, checkout });
}
