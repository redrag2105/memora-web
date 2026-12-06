import { createHmac } from "node:crypto";
import { z } from "zod";
import {
  finalQuoteAwaitingConfirmation, finalQuoteConfigurationSchema, finalQuoteFulfillmentSchema,
  finalQuoteOrderStatusSchema, finalQuoteReceiptSchema,
} from "../../lib/account-final-confirmation.ts";
import type { accountQuoteDetailSchema } from "../../lib/account-order-quote.ts";
import { readAccountOrderDetail, readOrderRings } from "../../lib/account-orders.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const money = z.int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const addressField = z.string().trim().min(1).max(500);
const addressSchema = z.object({
  street: addressField, ward: addressField.nullish(), district: addressField.nullish(), city: addressField,
});
const currentQuoteSchema = z.object({
  quoteId: id, quoteNo: z.string(), quoteType: z.literal("FINAL"), status: z.enum(["ISSUED", "ACCEPTED"]),
  subtotalAmount: money.default(0), totalAmount: money.positive(), deliveryAmount: money.default(0),
  adjustmentAmount: money.default(0), currency: z.literal("VND"),
});
const orderEnvelope = z.object({
  data: z.object({
    currentQuote: currentQuoteSchema,
    deliveryAddressJson: z.string().max(4096).optional(),
    items: z.array(finalQuoteConfigurationSchema.extend({ id, currentVersionId: id, personalizationPackage: z.literal("NONE") })).min(1).max(2),
  }),
});
const nonExpiringQuoteEnvelope = z.object({ data: z.object({ validUntil: z.literal("").nullish() }) });
const versionBinding = z.object({ ringItemId: id, ringItemVersionId: id, versionNo: z.int().positive() });
const confirmation = z.object({
  orderId: id, quoteId: id, status: z.literal("ACTIVE"), confirmedAt: date,
  items: z.array(versionBinding).min(1).max(2),
});
const writeResponse = z.object({
  statusCode: z.literal(200),
  data: confirmation.extend({ confirmationId: id, nextOrderStatus: finalQuoteOrderStatusSchema }),
});
const auditRow = z.looseObject({ orderId: id, quoteId: id, status: z.string() });
const confirmationAudit = z.object({ statusCode: z.literal(200), data: z.union([
  z.object({ orderId: id, confirmations: z.array(auditRow).default([]) }), z.array(auditRow),
]) });
const exactAuditRow = confirmation.extend({
  id, quoteNo: z.string(), quoteTotalAmount: money, invalidatedAt: z.literal("").nullish(),
  confirmedByCustomerIdentityId: id.optional().catch(undefined),
});

type QuoteDetail = z.output<typeof accountQuoteDetailSchema>;
type OrderStatus = z.output<typeof finalQuoteOrderStatusSchema>;
type VersionBinding = z.output<typeof versionBinding>;

export function finalQuoteConfirmationEnabled() {
  return process.env.MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION === "true";
}

function readAddress(raw: string | undefined) {
  if (!raw) return null;
  try {
    const address = addressSchema.safeParse(JSON.parse(raw)).data;
    return address ? [address.street, address.ward, address.district, address.city].filter((field): field is string => Boolean(field)) : null;
  } catch {
    return null;
  }
}

function currentFinalQuote(payload: unknown, orderId: string, quote: QuoteDetail["quote"]) {
  const detail = readAccountOrderDetail(payload, orderId);
  const order = orderEnvelope.safeParse(payload).data?.data;
  if (!detail || !order || !readOrderRings(payload).length) return null;
  const status = finalQuoteOrderStatusSchema.safeParse(detail.order.status).data;
  const current = order.currentQuote;
  if (!status || (current.status === "ISSUED" && status !== finalQuoteAwaitingConfirmation) ||
      current.quoteId !== quote.id || current.quoteNo !== quote.quoteNo || current.quoteType !== quote.quoteType ||
      current.status !== quote.status || current.totalAmount !== quote.totalAmount || current.currency !== quote.currency ||
      current.subtotalAmount !== quote.subtotalAmount || current.deliveryAmount !== quote.deliveryAmount ||
      current.adjustmentAmount !== quote.adjustmentAmount) return null;
  const mode = detail.order.fulfillmentMode;
  const address = mode === "DELIVERY" ? readAddress(order.deliveryAddressJson) : undefined;
  const fulfillment = finalQuoteFulfillmentSchema.safeParse({ mode, address }).data;
  if (!fulfillment) return null;
  return { status, fulfillment, rings: order.items.toSorted((a, b) => a.itemNo - b.itemNo) };
}

function completePriceBreakdown({ quote, lines }: QuoteDetail) {
  if (!quote.issuedAt || !lines.length || !lines.every((line) =>
    money.safeParse(line.unitAmount).success && money.safeParse(line.lineAmount).success &&
    (line.componentType.trim().toUpperCase() === "MAINTENANCE_PLAN" ? Boolean(line.ringNumber && line.maintenancePlan) : !line.maintenancePlan),
  )) return false;
  return lines.reduce((sum, line) => sum + BigInt(line.lineAmount), BigInt(0)) === BigInt(quote.subtotalAmount) &&
    BigInt(quote.subtotalAmount) + BigInt(quote.deliveryAmount) + BigInt(quote.adjustmentAmount) === BigInt(quote.totalAmount);
}

export function reviewFinalQuote({ orderId, orderPayload, quotePayload, detail, secret }: {
  orderId: string; orderPayload: unknown; quotePayload: unknown; detail: QuoteDetail; secret: Buffer;
}) {
  const { quote, lines } = detail;
  const current = currentFinalQuote(orderPayload, orderId, quote);
  if (!current || !nonExpiringQuoteEnvelope.safeParse(quotePayload).success || !completePriceBreakdown(detail)) return null;
  const rings = current.rings.map((ring) => finalQuoteConfigurationSchema.parse(ring));
  const items = current.rings.map(({ id, currentVersionId, versionNo }) => ({ ringItemId: id, ringItemVersionId: currentVersionId, versionNo }));
  const { fulfillment } = current;
  const snapshot = createHmac("sha256", secret).update(JSON.stringify({
    action: "account-final-quote-v1", orderId, quoteId: quote.id, version: quote.versionNo, quoteNo: quote.quoteNo,
    issuedAt: quote.issuedAt, subtotal: quote.subtotalAmount, delivery: quote.deliveryAmount, adjustment: quote.adjustmentAmount,
    total: quote.totalAmount, currency: quote.currency, lines: lines.map((line) => JSON.stringify(line)).sort(), items, rings, fulfillment,
  })).digest("hex");
  return { review: { snapshot, rings, fulfillment }, items, status: current.status, quote };
}

function sameVersions(items: VersionBinding[], expected: readonly VersionBinding[]) {
  return items.length === expected.length && expected.every((version) => items.some((item) =>
    item.ringItemId === version.ringItemId && item.ringItemVersionId === version.ringItemVersionId && item.versionNo === version.versionNo,
  ));
}

export function readFinalQuoteWrite(payload: unknown, orderId: string, quoteId: string, items: VersionBinding[]) {
  const row = writeResponse.safeParse(payload).data?.data;
  if (!row || row.orderId !== orderId || row.quoteId !== quoteId || !sameVersions(row.items, items)) return null;
  return finalQuoteReceiptSchema.parse({ ...row, orderStatus: row.nextOrderStatus });
}

export function readFinalQuoteAudit(
  payload: unknown, orderId: string, quote: QuoteDetail["quote"], items: VersionBinding[], status: OrderStatus,
  expectedIdentityId?: string,
) {
  const { data } = confirmationAudit.parse(payload);
  if (!Array.isArray(data) && data.orderId !== orderId) return null;
  const rows = Array.isArray(data) ? data : data.confirmations;
  if (rows.some((row) => row.orderId !== orderId)) return null;
  const active = rows.filter((row) => row.status === "ACTIVE");
  if (active.length !== 1) return null;
  const row = exactAuditRow.safeParse(active[0]).data;
  if (!row || row.quoteId !== quote.id || row.quoteNo !== quote.quoteNo || row.quoteTotalAmount !== quote.totalAmount ||
      (expectedIdentityId !== undefined && row.confirmedByCustomerIdentityId !== expectedIdentityId) ||
      !sameVersions(row.items, items)) return null;
  return finalQuoteReceiptSchema.parse({ ...row, confirmationId: row.id, orderStatus: status });
}
