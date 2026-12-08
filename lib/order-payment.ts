import { z } from "zod";
import { payableOrderStage, payOsCheckoutUrl } from "./pay-os-resume.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
const fields = { stage: payableOrderStage, amount: z.int().positive() };
export const orderPaymentQuery = z.strictObject({ order: id });
export const orderPaymentInput = z.strictObject({ orderId: id, snapshot });
export const orderPaymentReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  transactionId: id, paymentStage: fields.stage, amount: fields.amount, currency: z.literal("VND"), status: z.literal("PENDING"),
  checkoutUrl: payOsCheckoutUrl, expiresAt: z.iso.datetime({ offset: true }),
}) });
export const orderPaymentView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("unavailable") }),
  z.object({ state: z.literal("review"), ...fields, snapshot, pending: z.boolean() }),
  z.object({ state: z.literal("checkout"), url: payOsCheckoutUrl, expiresAt: z.iso.datetime({ offset: true }) }),
]);
export type OrderPaymentView = z.infer<typeof orderPaymentView>;
