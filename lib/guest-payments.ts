import { z } from "zod";
import { readOrderReceipt, receiptSchema } from "./account-orders.ts";
import { allNonePaymentStage } from "./pay-os-resume.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const code = z.string().min(1).max(120);
const attempt = z.object({
  id,
  paymentStage: allNonePaymentStage,
  status: z.enum(["PENDING", "SUCCEEDED", "FAILED", "EXPIRED", "CANCELLED"]),
  amount: z.number().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[A-Z]{3}$/),
  paymentMethod: code.nullish(),
  requestedAt: date,
  completedAt: date.nullish(),
});
const attemptDetail = attempt.extend({ failedAt: date.nullish(), receiptNo: code.nullish(), receiptIssuedAt: date.nullish() });
const transaction = z.looseObject({ id, orderId: id, paymentStage: code, transactionType: code });
const listResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({ orderId: id, payments: z.array(transaction).default([]) }),
});
const detailResponse = z.object({ statusCode: z.literal(200), data: transaction });
const receiptSummary = receiptSchema.omit({ orderNo: true, paymentStage: true });

export const guestPaymentHistorySchema = z.object({ orderId: id, payments: z.array(attempt) });
export const guestPaymentViewSchema = z.object({
  orderId: id, payment: attemptDetail, receiptAvailable: z.literal(true).optional(), canResumePayOs: z.literal(true).optional(),
});
export const guestReceiptViewSchema = z.object({
  orderId: id,
  paymentId: id,
  receipt: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value: receiptSummary }),
    z.object({ state: z.literal("not-issued") }),
  ]),
});

function isGuestSalePayment({ paymentStage, transactionType }: z.infer<typeof transaction>) {
  return allNonePaymentStage.safeParse(paymentStage).success && transactionType === "PAYMENT";
}

export function readGuestPaymentHistory(payload: unknown, orderId: string) {
  const { data } = listResponse.parse(payload);
  if (data.orderId !== orderId || data.payments.some((row) => row.orderId !== orderId) ||
      new Set(data.payments.map(({ id }) => id)).size !== data.payments.length) throw new Error("Unexpected payment history");
  return data.payments.filter(isGuestSalePayment).map((row) => attempt.parse(row));
}

export function readGuestPayment(payload: unknown, orderId: string, paymentId: string) {
  const { data } = detailResponse.parse(payload);
  return data.orderId === orderId && data.id === paymentId && isGuestSalePayment(data) ? attemptDetail.parse(data) : null;
}

export function readGuestReceipt(
  payload: unknown, order: { id: string; orderNo: string }, payment: z.infer<typeof attemptDetail>,
) {
  const receipt = readOrderReceipt(payload, order.id, payment.id, order.orderNo);
  if (!receipt || payment.status !== "SUCCEEDED" || receipt.paymentStage !== payment.paymentStage ||
      receipt.amount !== payment.amount || receipt.currency !== payment.currency ||
      (payment.paymentMethod && receipt.paymentMethod !== payment.paymentMethod)) {
    throw new Error("Unexpected guest payment receipt");
  }
  return receiptSummary.parse(receipt);
}
