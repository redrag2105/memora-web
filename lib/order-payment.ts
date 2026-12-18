import { z } from "zod";
import { payableOrderStage, payOsCheckoutUrl, payOsQrPayload } from "./pay-os-resume.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
const fields = { stage: payableOrderStage, amount: z.int().positive() };
const checkout = z.object({ url: payOsCheckoutUrl, expiresAt: z.iso.datetime({ offset: true }), qrCode: payOsQrPayload.optional(), attemptId: id.optional() });
export const orderPaymentQuery = z.strictObject({ order: id, attempt: id.optional(), quote: id.optional() });
export const orderPaymentInput = z.strictObject({ orderId: id, snapshot, quote: id.optional(), returnToCheckout: z.literal(true).optional() });
export const orderPaymentReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  transactionId: id, paymentStage: fields.stage, amount: fields.amount, currency: z.literal("VND"), status: z.literal("PENDING"),
  checkoutUrl: payOsCheckoutUrl, expiresAt: z.iso.datetime({ offset: true }), qrCode: z.unknown().optional(),
}) });
export const orderPaymentView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("unavailable") }),
  z.object({ state: z.literal("confirmed"), ...fields, attemptId: id }),
  z.object({ state: z.literal("review"), ...fields, snapshot, pending: z.boolean(), checkout: checkout.optional(),
    deadline: z.iso.datetime({ offset: true }).optional() }),
  checkout.extend({ state: z.literal("checkout") }),
]);
export type OrderPaymentView = z.infer<typeof orderPaymentView>;
const completedPayOs = z.object({ statusCode: z.literal(200), data: z.object({
  id, orderId: id, paymentStage: fields.stage, amount: fields.amount, currency: z.literal("VND"), status: z.literal("SUCCEEDED"),
  transactionType: z.literal("PAYMENT"), paymentMethod: z.literal("PAYOS"),
}) });

export function readPayOsConfirmation(payload: unknown, orderId: string, attemptId: string) {
  const result = completedPayOs.safeParse(payload).data?.data;
  return result?.id === attemptId && result.orderId === orderId
    ? { state: "confirmed" as const, amount: result.amount, stage: result.paymentStage, attemptId } : undefined;
}
