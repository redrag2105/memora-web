import { z } from "zod";
import { deliveryProgress, orderForDeliveryQr } from "./delivery-qr.ts";
import { payOsCheckoutUrl } from "./pay-os-resume.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
const time = z.iso.datetime({ offset: true });
export const feeAmount = 30_000;
const money = { amount: z.literal(feeAmount), currency: z.literal("VND") };
const paymentStage = z.literal("REDELIVERY_FEE");

export const redeliveryQuery = z.strictObject({ order: id });
export const redeliveryPaymentInput = z.strictObject({ orderId: id, snapshot });
export const redeliveryOrder = orderForDeliveryQr.extend({ data: orderForDeliveryQr.shape.data.extend({
  currentQuote: z.object({ quoteId: id, quoteType: z.string(), status: z.string(), currency: z.string() }).optional(),
}) });
export const redeliveryProgress = deliveryProgress.extend({ data: deliveryProgress.shape.data.extend({
  redeliveryId: id.optional(), redeliveryAmountDue: z.number().nonnegative().default(0),
}) });

const checkoutUrl = payOsCheckoutUrl;
export const redeliveryPaymentReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  transactionId: id, status: z.literal("PENDING"), ...money, amountDue: z.literal(feeAmount).optional(), paymentStage, checkoutUrl, expiresAt: time,
}) });
export const redeliveryPaymentDetail = z.object({ statusCode: z.literal(200), data: z.object({
  id, orderId: id, transactionType: z.literal("PAYMENT"), paymentStage, ...money,
  paymentMethod: z.literal("PAYOS"), status: z.string(), completedAt: time.optional(),
  metadataJson: z.string().max(8192),
}) });
export const redeliveryPaymentMetadata = z.object({ redeliveryId: id, checkoutUrl: checkoutUrl.optional() });
export const redeliveryPaymentView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("unavailable") }),
  z.object({ state: z.enum(["due", "pending"]), ...money, snapshot }),
  z.object({ state: z.literal("paid"), ...money }),
  z.object({ state: z.literal("checkout"), ...money, checkoutUrl, expiresAt: time }),
]);

export type RedeliveryPaymentView = z.infer<typeof redeliveryPaymentView>;
