import { z } from "zod";
import { readOrderRings } from "./account-orders.ts";

const id = z.uuid();
const expiry = z.iso.datetime({ offset: true });
const money = z.int().positive();
export const payableOrderStage = z.enum(["DEPOSIT_P1", "MILESTONE_P2", "FINAL_P3", "FULL_PAYMENT"]);
export const allNonePaymentStage = payableOrderStage.exclude(["MILESTONE_P2"]);
const expectedStatus = { DEPOSIT_P1: "AWAITING_P1", MILESTONE_P2: "AWAITING_P2", FINAL_P3: "READY_FOR_HANDOVER", FULL_PAYMENT: "READY_FOR_HANDOVER" };
export const payOsCheckoutUrl = z.string().max(512).regex(/^https:\/\/pay\.payos\.vn\/web\/[A-Za-z0-9_-]+$/);
export const payOsResumeCommand = z.strictObject({ orderId: id, paymentId: id, amount: money });
export const payOsResumeResult = z.object({ url: payOsCheckoutUrl, expiresAt: expiry });

const order = z.object({ statusCode: z.literal(200), data: z.object({
  id, status: z.string(), currentQuote: z.object({ quoteId: id, quoteType: z.string(), status: z.string(), currency: z.literal("VND") }),
  nextPayment: z.object({ stage: payableOrderStage, amountDue: money, currency: z.literal("VND"), canPay: z.literal(true),
    expiresAt: expiry.optional(), pendingAttempt: z.object({ transactionId: id, expiresAt: expiry }).optional() }),
}) });
const transaction = z.object({ statusCode: z.literal(200), data: z.object({
  id, orderId: id, amount: money, currency: z.literal("VND"), paymentStage: payableOrderStage, status: z.literal("PENDING"),
  transactionType: z.literal("PAYMENT"), paymentMethod: z.literal("PAYOS"), provider: z.literal("PAYOS"), metadataJson: z.string().max(8192),
}) });
const storedLink = z.object({ checkoutUrl: payOsCheckoutUrl });

export function readPayableOrder(payload: unknown, orderId: string) {
  const parsed = order.safeParse(payload).data?.data;
  if (!parsed || parsed.id !== orderId) return null;
  const { currentQuote, nextPayment, status } = parsed;
  const { pendingAttempt, stage, amountDue, expiresAt } = nextPayment;
  const rings = readOrderRings(payload);
  if (rings.length === 0 || rings.some(({ personalizationPackage }) => !personalizationPackage)) return null;
  const allNone = rings.every(({ personalizationPackage }) => personalizationPackage === "NONE");
  if ((allNone && !allNonePaymentStage.safeParse(stage).success) || (!allNone && stage === "FULL_PAYMENT")) return null;
  const provisional = stage === "DEPOSIT_P1" && !allNone;
  if ((expiresAt && Date.parse(expiresAt) <= Date.now()) || expectedStatus[stage] !== status ||
      currentQuote.quoteType !== (provisional ? "PROVISIONAL" : "FINAL") || currentQuote.status !== (provisional ? "ISSUED" : "ACCEPTED")) return null;
  return { quoteId: currentQuote.quoteId, stage, amount: amountDue, pendingAttempt, allNone };
}

export function pendingPayOsOrder(payload: unknown, orderId: string, paymentId: string) {
  const current = readPayableOrder(payload, orderId);
  const attempt = current?.pendingAttempt;
  if (!current || !attempt || attempt.transactionId !== paymentId || Date.parse(attempt.expiresAt) <= Date.now()) return null;
  return { quoteId: current.quoteId, stage: current.stage, amount: current.amount, expiresAt: attempt.expiresAt, allNone: current.allNone };
}

export function readPendingPayOsLink(payload: unknown, orderId: string, paymentId: string, pending: NonNullable<ReturnType<typeof pendingPayOsOrder>>) {
  const payment = transaction.safeParse(payload).data?.data;
  if (!payment || payment.id !== paymentId || payment.orderId !== orderId || payment.paymentStage !== pending.stage || payment.amount !== pending.amount) return null;
  try {
    return storedLink.safeParse(JSON.parse(payment.metadataJson)).data?.checkoutUrl ?? null;
  } catch {
    return null;
  }
}

export function canResumePayOs(order: unknown, payment: unknown, orderId: string, paymentId: string, guest = false) {
  const pending = pendingPayOsOrder(order, orderId, paymentId);
  return Boolean(pending && (!guest || pending.allNone) && readPendingPayOsLink(payment, orderId, paymentId, pending));
}
