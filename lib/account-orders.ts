import { z } from "zod";
import { accountQuoteSummarySchema } from "./account-order-quote.ts";

export { readOrderQuotes } from "./account-order-quote.ts";

const date = z.iso.datetime({ offset: true });
const reference = z.string().min(1).max(120);
const label = z.string().min(1).max(500);
const currency = z.string().regex(/^[A-Z]{3}$/);
const amount = z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const nonnegativeAmount = amount.nonnegative();
const baseOrderSchema = z.object({ id: z.uuid(), orderNo: reference, status: reference, createdAt: date });
const orderSummarySchema = baseOrderSchema.extend({
  itemsCount: z.number().int().nonnegative(), totalAmount: nonnegativeAmount, currency,
});
const orderDetailSchema = baseOrderSchema.extend({ fulfillmentMode: reference.nullish(), updatedAt: date });
const packageType = z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]);
const ringSchema = z.object({
  id: z.uuid(), itemNo: z.int().min(1).max(2), templateName: label,
});
const ringVersionReferenceSchema = ringSchema.extend({
  currentVersionId: z.uuid(), versionNo: z.int().positive(),
  personalizationPackage: packageType.optional().catch(undefined),
});
const ringVersionSchema = z.object({
  id: z.uuid(), versionNo: z.int().positive(), templateName: label, materialName: label,
  targetSize: z.number().positive(), personalizationPackage: packageType,
  createdAt: date,
});
export const accountRingHistorySchema = z.object({
  order: orderDetailSchema, ring: ringSchema,
  versions: z.array(ringVersionSchema.extend({ isCurrent: z.boolean() })).min(1),
});
const paginationSchema = z.object({ page: z.number().int().positive(), totalPages: z.number().int().nonnegative() });
export const accountOrdersPageSchema = paginationSchema.extend({ orders: z.array(orderSummarySchema) });

const lineItemSchema = z.object({
  componentType: reference, description: label.nullish(), quantity: z.number().positive(), unitAmount: amount, lineAmount: amount,
});
const confirmationSchema = z.object({
  id: reference, quoteNo: reference, status: reference, confirmedAt: date, invalidatedAt: date.nullish(),
});
const paymentSchema = z.object({
  id: z.uuid(), transactionType: reference, paymentStage: reference, amount: nonnegativeAmount, currency, status: reference,
  paymentMethod: reference.nullish(), requestedAt: date, completedAt: date.nullish(), receiptNo: reference.nullish(),
});
const paymentDetailsSchema = paymentSchema.extend({
  failedAt: date.nullish(), receiptIssuedAt: date.nullish(),
});
export const accountPaymentViewSchema = z.object({ order: orderDetailSchema, payment: paymentDetailsSchema });
const pendingPaymentSchema = z.object({ expiresAt: date.optional() });
const nextPaymentSchema = z.object({
  stage: z.enum(["DEPOSIT_P1", "MILESTONE_P2", "FINAL_P3", "FULL_PAYMENT"]),
  amountDue: nonnegativeAmount,
  paidAmount: nonnegativeAmount,
  orderTotal: nonnegativeAmount.positive(),
  currency,
  canPay: z.boolean(),
  expiresAt: date.optional(),
  pendingAttempt: pendingPaymentSchema.optional(),
});
const upstreamNextPaymentSchema = nextPaymentSchema.extend({
  // The gateway's proto3 loader can omit default field values.
  amountDue: nonnegativeAmount.default(0),
  paidAmount: nonnegativeAmount.default(0),
  canPay: z.boolean().default(false),
  pendingAttempt: pendingPaymentSchema.extend({ transactionId: z.uuid() }).transform(({ expiresAt }) => ({ expiresAt })).optional(),
});
export const receiptSchema = z.object({
  receiptNo: reference, orderNo: reference, paymentStage: reference, amount: nonnegativeAmount, currency, paymentMethod: reference,
  completedAt: date, issuedAt: date,
});
const invoiceSchema = z.object({
  invoiceNo: reference, orderNo: reference, issuedAt: date, totalAmount: nonnegativeAmount,
  totalPaidAmount: nonnegativeAmount, remainingAmount: nonnegativeAmount, currency, items: z.array(lineItemSchema),
});
const consentProgressSchema = z.object({
  consentType: z.enum(["FINGERPRINT_PROCESSING", "SOUNDWAVE_PROCESSING"]),
  status: z.enum(["ACCEPTED", "REVOKED"]),
  acceptedAt: date,
  revokedAt: date.nullable(),
  ringCount: z.number().int().min(1).max(2),
});
const sourceStatus = z.enum(["PENDING", "ACCEPTED", "PROCESSING", "READY", "PROCESSING_FAILED"]);
const sourceProgressSchema = z.object({
  sourceType: z.enum(["FINGERPRINT", "SOUNDWAVE"]),
  status: sourceStatus,
  acceptedAt: date.nullable(),
  ringCount: z.number().int().nonnegative().max(2),
});

function section<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value }),
    z.object({ state: z.enum(["absent", "unavailable"]) }),
  ]);
}

export const accountOrderViewSchema = z.object({
  order: orderDetailSchema,
  rings: z.array(ringSchema).max(2),
  storeHandoverStatusAvailable: z.boolean(),
  quotes: section(z.array(accountQuoteSummarySchema)),
  confirmations: section(z.array(confirmationSchema)),
  nextPayment: section(nextPaymentSchema),
  payments: section(z.array(paymentSchema)),
  invoice: section(invoiceSchema),
  consents: section(z.array(consentProgressSchema)),
  personalizationSources: section(z.array(sourceProgressSchema)),
});

export type AccountOrdersPage = z.infer<typeof accountOrdersPageSchema>;
export type AccountOrderView = z.infer<typeof accountOrderViewSchema>;
export type AccountOrderReceipt = z.infer<typeof receiptSchema>;
export type AccountRingHistory = z.infer<typeof accountRingHistorySchema>;
export type AccountPaymentView = z.infer<typeof accountPaymentViewSchema>;
export const accountPickupProgressSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("COMPLETED"), completedAt: date }),
  z.object({ status: z.enum(["NOT_STARTED", "CREATED", "VERIFIED", "EXPIRED"]) }),
]);

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ statusCode: z.literal(200), data });
}

const listResponse = envelope(z.array(orderSummarySchema))
  .extend({ meta: paginationSchema });
const accountDetailResponse = envelope(orderDetailSchema.extend({ nextPayment: z.unknown() }));
const orderRingResponse = envelope(z.object({ items: z.array(ringVersionReferenceSchema).min(1).max(2) }));
const ringVersionsResponse = envelope(z.object({
  orderId: z.uuid(), ringItemId: z.uuid(), versions: z.array(ringVersionSchema).min(1),
}));
const pickupProgressResponse = envelope(z.discriminatedUnion("status", [
  z.object({ status: z.literal("COMPLETED"), handoverId: z.uuid(), completedAt: date, sessionId: z.never().optional() }),
  z.object({ status: z.enum(["CREATED", "VERIFIED", "EXPIRED"]), sessionId: z.uuid(), completedAt: z.never().optional(), handoverId: z.never().optional() }),
  z.object({ status: z.literal("NOT_STARTED"), sessionId: z.never().optional(), completedAt: z.never().optional(), handoverId: z.never().optional() }),
]));
const confirmationRows = z.array(confirmationSchema.extend({ orderId: z.uuid() }));
const paymentRows = z.array(paymentSchema.extend({ orderId: z.uuid() }));
const confirmationsResponse = envelope(z.union([
  z.object({ orderId: z.uuid(), confirmations: confirmationRows.default([]) }), confirmationRows,
]));
const paymentsResponse = envelope(z.union([
  z.object({ orderId: z.uuid(), totalPaidAmount: nonnegativeAmount.default(0), currency, payments: paymentRows.default([]) }), paymentRows,
]));
const paymentDetailsResponse = envelope(paymentDetailsSchema.extend({ orderId: z.uuid() }));
const receiptResponse = envelope(receiptSchema.extend({ orderId: z.uuid(), transactionId: z.uuid() }));
const invoiceResponse = envelope(invoiceSchema.extend({ orderId: z.uuid() }));
const consentsResponse = envelope(z.object({
  items: z.array(consentProgressSchema.omit({ ringCount: true }).extend({
    orderId: z.uuid(), ringItemIds: z.array(z.uuid()).min(1).max(2),
  })),
}));
const sourcesResponse = envelope(z.array(z.discriminatedUnion("status", [
  sourceProgressSchema.omit({ ringCount: true }).extend({ ringItemIds: z.array(z.uuid()).max(2) }),
  z.object({ status: z.literal("DELETED") }),
])));

export function readOrderPage(payload: unknown, page: number): AccountOrdersPage {
  const { data, meta } = listResponse.parse(payload);
  if (meta.page !== page || new Set(data.map(({ id }) => id)).size !== data.length) {
    throw new Error("Unexpected order page");
  }
  return { ...meta, orders: data };
}

export function readAccountOrderDetail(payload: unknown, id: string) {
  const { data: { nextPayment, ...order } } = accountDetailResponse.parse(payload);
  if (order.id !== id) return null;
  if (nextPayment == null) return { order, nextPayment: { state: "absent" as const } };
  const payment = upstreamNextPaymentSchema.safeParse(nextPayment);
  return {
    order,
    nextPayment: payment.success
      ? { state: "ready" as const, value: payment.data }
      : { state: "unavailable" as const },
  };
}

export function readOrderRings(payload: unknown) {
  const rings = orderRingResponse.safeParse(payload).data?.data.items;
  if (!rings || new Set(rings.map(({ id }) => id)).size !== rings.length ||
      new Set(rings.map(({ itemNo }) => itemNo)).size !== rings.length) return [];
  return rings.toSorted((a, b) => a.itemNo - b.itemNo);
}

export function readOrderPickupProgress(payload: unknown) {
  return accountPickupProgressSchema.parse(pickupProgressResponse.parse(payload).data);
}

export function readRingVersions(
  payload: unknown,
  orderId: string,
  ring: z.infer<typeof ringVersionReferenceSchema>,
): AccountRingHistory["versions"] {
  const { data } = ringVersionsResponse.parse(payload);
  if (data.orderId !== orderId || data.ringItemId !== ring.id ||
      new Set(data.versions.map(({ id }) => id)).size !== data.versions.length ||
      new Set(data.versions.map(({ versionNo }) => versionNo)).size !== data.versions.length ||
      !data.versions.some(({ id, versionNo }) => id === ring.currentVersionId && versionNo === ring.versionNo) ||
      data.versions.some(({ versionNo }) => versionNo > ring.versionNo)) {
    throw new Error("Unexpected ring version history");
  }
  return data.versions.toSorted((a, b) => b.versionNo - a.versionNo)
    .map((version) => ({ ...version, isCurrent: version.id === ring.currentVersionId }));
}

export function readOrderConfirmations(payload: unknown, id: string) {
  const { data } = confirmationsResponse.parse(payload);
  if (!Array.isArray(data) && data.orderId !== id) throw new Error("Unexpected order confirmations");
  return (Array.isArray(data) ? data : data.confirmations).map(({ orderId, ...confirmation }) => {
    if (orderId !== id) throw new Error("Unexpected order confirmation");
    return confirmation;
  });
}

export function readOrderPayments(payload: unknown, id: string) {
  const { data } = paymentsResponse.parse(payload);
  if (!Array.isArray(data) && data.orderId !== id) throw new Error("Unexpected order payments");
  return (Array.isArray(data) ? data : data.payments).map(({ orderId, ...payment }) => {
    if (orderId !== id) throw new Error("Unexpected order payment");
    return payment;
  });
}

export function readOrderPayment(payload: unknown, id: string, transaction: string) {
  const { data: { orderId, ...payment } } = paymentDetailsResponse.parse(payload);
  return orderId === id && payment.id === transaction ? payment : null;
}

export function readOrderReceipt(payload: unknown, id: string, transaction: string, number: string) {
  const { data: { orderId, transactionId, ...receipt } } = receiptResponse.parse(payload);
  return orderId === id && transactionId === transaction && receipt.orderNo === number ? receipt : null;
}

export function readOrderInvoice(payload: unknown, id: string, number: string) {
  const { data: { orderId, ...invoice } } = invoiceResponse.parse(payload);
  if (orderId !== id || invoice.orderNo !== number) throw new Error("Unexpected order invoice");
  return invoice;
}

export function readOrderConsents(payload: unknown, id: string) {
  return consentsResponse.parse(payload).data.items.map(({ orderId, ringItemIds, ...consent }) => {
    if (orderId !== id) throw new Error("Unexpected order consent");
    return { ...consent, ringCount: new Set(ringItemIds).size };
  });
}

export function readOrderPersonalizationSources(payload: unknown) {
  return sourcesResponse.parse(payload).data.flatMap((source) => {
    if (source.status === "DELETED") return [];
    const { ringItemIds, ...progress } = source;
    return [{ ...progress, ringCount: new Set(ringItemIds).size }];
  });
}
