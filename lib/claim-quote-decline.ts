import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
export const claimQuoteDeclineQuery = z.strictObject({ claim: id, quote: id });
export const claimQuoteDeclineInput = z.strictObject({
  claimId: id, quoteId: id, snapshot, confirmed: z.literal(true), reason: z.string().trim().min(1).max(1000).optional(),
});
export const claimQuoteDeclineView = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("review"), quoteId: id, snapshot, quoteNo: z.string().min(1).max(120), totalAmount: z.int().positive(),
    currency: z.literal("VND"), servicePaymentsReceived: z.int().nonnegative().optional(),
  }),
  z.object({ state: z.literal("declined"), quoteId: id }),
]);
