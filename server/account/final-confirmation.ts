import { createHmac } from "node:crypto";
import { z } from "zod";
import {
  finalQuoteAwaitingConfirmation, finalQuoteAwaitingP1, finalQuoteAwaitingP2, finalQuoteConfigurationSchema, finalQuoteFulfillmentSchema,
  finalQuoteOrderStatusSchema, finalQuotePackageSchema, finalQuoteReceiptSchema,
  finalQuotePaymentReviewSchema,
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
    items: z.array(finalQuoteConfigurationSchema.extend({ id, currentVersionId: id, personalizationPackage: finalQuotePackageSchema })).min(1).max(2),
  }),
});
const nonExpiringQuoteEnvelope = z.object({ data: z.object({ validUntil: z.literal("").nullish() }) });
const standardOptions = z.object({ statusCode: z.literal(200), data: z.array(z.object({
  id, status: z.string(), isCertified: z.boolean(),
})).max(100) });
const quoteRingDetails = z.object({ statusCode: z.literal(200), data: z.object({
  id, orderId: id, currentVersionId: id, versionNo: z.int().positive(), itemNo: z.int().min(1).max(2),
  gemstones: z.array(z.object({
    slotNumber: z.int().nonnegative(), gemstoneSlotId: id, gemstoneOptionId: id, gemstoneName: z.string().trim().min(1).max(500),
  })).max(20).default([]),
}) });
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
type ReviewedGemstones = Map<number, z.output<typeof quoteRingDetails>["data"]["gemstones"]>;
type QuoteReviewInput = { orderId: string; orderPayload: unknown; quotePayload: unknown; detail: QuoteDetail; secret: Buffer };

function readAddress(raw: string | undefined) {
  if (!raw) return null;
  try {
    const address = addressSchema.safeParse(JSON.parse(raw)).data;
    return address ? [address.street, address.ward, address.district, address.city].filter((field): field is string => Boolean(field)) : null;
  } catch {
    return null;
  }
}

function currentFinalQuote(payload: unknown, orderId: string, quote: QuoteDetail["quote"], allowPersonalized: boolean) {
  const detail = readAccountOrderDetail(payload, orderId);
  const order = orderEnvelope.safeParse(payload).data?.data;
  if (!detail || !order || !readOrderRings(payload).length) return null;
  const status = finalQuoteOrderStatusSchema.safeParse(detail.order.status).data;
  const current = order.currentQuote;
  const personalized = order.items.some(({ personalizationPackage }) => personalizationPackage !== "NONE");
  if (!status || (personalized && !allowPersonalized) ||
      (status === finalQuoteAwaitingP2 && !personalized) || (status === finalQuoteAwaitingP1 && personalized) ||
      (current.status === "ISSUED" && status !== finalQuoteAwaitingConfirmation && !(personalized && status === finalQuoteAwaitingP2)) ||
      (current.status === "ACCEPTED" && personalized && status === finalQuoteAwaitingConfirmation) ||
      order.items.some(({ personalizationPackage, memoryEnabled }) => personalizationPackage === "NONE" && memoryEnabled) ||
      current.quoteId !== quote.id || current.quoteNo !== quote.quoteNo || current.quoteType !== quote.quoteType ||
      current.status !== quote.status || current.totalAmount !== quote.totalAmount || current.currency !== quote.currency ||
      current.subtotalAmount !== quote.subtotalAmount || current.deliveryAmount !== quote.deliveryAmount ||
      current.adjustmentAmount !== quote.adjustmentAmount) return null;
  const mode = detail.order.fulfillmentMode;
  const address = mode === "DELIVERY" ? readAddress(order.deliveryAddressJson) : undefined;
  const fulfillment = finalQuoteFulfillmentSchema.safeParse({ mode, address }).data;
  if (!fulfillment) return null;
  return { status, fulfillment, personalized, rings: order.items.toSorted((a, b) => a.itemNo - b.itemNo) };
}

function completePriceBreakdown({ quote, lines }: QuoteDetail) {
  if (!quote.issuedAt || !lines.length || !lines.every((line) =>
    money.safeParse(line.unitAmount).success && money.safeParse(line.lineAmount).success &&
    (line.componentType.trim().toUpperCase() === "MAINTENANCE_PLAN" ? Boolean(line.ringNumber && line.maintenancePlan) : !line.maintenancePlan),
  )) return false;
  return lines.reduce((sum, line) => sum + BigInt(line.lineAmount), BigInt(0)) === BigInt(quote.subtotalAmount) &&
    BigInt(quote.subtotalAmount) + BigInt(quote.deliveryAmount) + BigInt(quote.adjustmentAmount) === BigInt(quote.totalAmount);
}

export function reviewFinalQuoteProductionPayment(orderId: string, payload: unknown, detail: QuoteDetail) {
  const current = currentFinalQuote(payload, orderId, detail.quote, true);
  const order = readAccountOrderDetail(payload, orderId);
  const due = order?.nextPayment?.state === "ready" ? order.nextPayment.value : undefined;
  if (current?.status !== finalQuoteAwaitingP2 || !current.personalized || detail.quote.status !== "ISSUED" ||
      due?.stage !== "MILESTONE_P2" || due.orderTotal !== detail.quote.totalAmount || due.currency !== detail.quote.currency ||
      !completePriceBreakdown(detail)) return;
  return finalQuotePaymentReviewSchema.safeParse({ rings: current.rings, fulfillment: current.fulfillment,
    amountDue: due.amountDue, canPay: due.canPay }).data;
}

export function reviewFinalQuote({ orderId, orderPayload, quotePayload, detail, secret }: QuoteReviewInput,
  allowPersonalized = false, reviewedGemstones?: ReviewedGemstones) {
  const { quote, lines } = detail;
  const current = currentFinalQuote(orderPayload, orderId, quote, allowPersonalized);
  if (!current || !nonExpiringQuoteEnvelope.safeParse(quotePayload).success || !completePriceBreakdown(detail)) return null;
  if (quote.status === "ISSUED" && current.status !== finalQuoteAwaitingConfirmation) return null;
  if (current.personalized) {
    const allowed = new Set(["RING_BLANK", "PERSONALIZATION", "RESIZE", "MAINTENANCE_PLAN"]);
    const components = new Set<string>();
    for (const { ringNumber, componentType, quantity } of lines) {
      const key = `${ringNumber}:${componentType}`;
      if (componentType === "GEMSTONE" && ringNumber && quantity === 1 && reviewedGemstones?.has(ringNumber)) continue;
      if (quantity !== 1 || !ringNumber || !allowed.has(componentType) || components.has(key)) return null;
      components.add(key);
    }
    if (current.rings.some(({ itemNo, personalizationPackage }) => !components.has(`${itemNo}:RING_BLANK`) ||
      (personalizationPackage !== "NONE") !== components.has(`${itemNo}:PERSONALIZATION`))) return null;
  }
  const rings = current.rings.map(({ personalizationPackage, ...ring }) => {
    const gemstones = reviewedGemstones?.get(ring.itemNo)?.map(({ slotNumber, gemstoneName }) => ({ slotNumber, name: gemstoneName }));
    return finalQuoteConfigurationSchema.parse({ ...ring, ...(current.personalized && { personalizationPackage }),
      ...(gemstones?.length && { gemstones }) });
  });
  const items = current.rings.map(({ id, currentVersionId, versionNo }) => ({ ringItemId: id, ringItemVersionId: currentVersionId, versionNo }));
  const { fulfillment } = current;
  const snapshot = createHmac("sha256", secret).update(JSON.stringify({
    action: "account-final-quote-v1", orderId, quoteId: quote.id, version: quote.versionNo, quoteNo: quote.quoteNo,
    issuedAt: quote.issuedAt, subtotal: quote.subtotalAmount, delivery: quote.deliveryAmount, adjustment: quote.adjustmentAmount,
    total: quote.totalAmount, currency: quote.currency, lines: lines.map((line) => JSON.stringify(line)).sort(), items, rings, fulfillment,
    ...(reviewedGemstones && { gemstones: [...reviewedGemstones] }),
  })).digest("hex");
  return { review: { snapshot, rings, fulfillment }, items, status: current.status, quote, personalized: current.personalized };
}

export async function reviewAccountFinalQuote(input: QuoteReviewInput, read: (path: string) => Promise<unknown>) {
  const { orderId, orderPayload, detail } = input;
  const gemstoneLines = detail.lines.filter(({ componentType }) => componentType === "GEMSTONE");
  const current = currentFinalQuote(orderPayload, orderId, detail.quote, true);
  if (!current?.personalized || !gemstoneLines.length) return reviewFinalQuote(input, true);
  if (!completePriceBreakdown(detail) || gemstoneLines.some(({ ringNumber, quantity }) => !ringNumber || quantity !== 1)) return null;

  const [optionsPayload, ...ringPayloads] = await Promise.all([
    read("/catalog/gemstone-options?isCertified=false&page=1&limit=100"),
    ...current.rings.map(({ id }) => read(`/orders/${orderId}/items/${id}`)),
  ]);
  const options = standardOptions.safeParse(optionsPayload).data?.data;
  if (!options || new Set(options.map(({ id }) => id)).size !== options.length) return null;
  const standard = new Set(options.filter(({ status, isCertified }) => status === "ACTIVE" && !isCertified).map(({ id }) => id));
  const reviewed = new Map<number, z.output<typeof quoteRingDetails>["data"]["gemstones"]>();
  for (const [index, ring] of current.rings.entries()) {
    const loaded = quoteRingDetails.safeParse(ringPayloads[index]).data?.data;
    if (!loaded || loaded.orderId !== orderId || loaded.id !== ring.id || loaded.itemNo !== ring.itemNo ||
        loaded.currentVersionId !== ring.currentVersionId || loaded.versionNo !== ring.versionNo ||
        loaded.gemstones.length !== gemstoneLines.filter(({ ringNumber }) => ringNumber === ring.itemNo).length ||
        loaded.gemstones.some(({ gemstoneOptionId }) => !standard.has(gemstoneOptionId)) ||
        new Set(loaded.gemstones.map(({ slotNumber }) => slotNumber)).size !== loaded.gemstones.length ||
        new Set(loaded.gemstones.map(({ gemstoneSlotId }) => gemstoneSlotId)).size !== loaded.gemstones.length) return null;
    reviewed.set(ring.itemNo, loaded.gemstones.toSorted((a, b) => a.slotNumber - b.slotNumber));
  }
  return reviewFinalQuote(input, true, reviewed);
}

function sameVersions(items: VersionBinding[], expected: readonly VersionBinding[]) {
  return items.length === expected.length && expected.every((version) => items.some((item) =>
    item.ringItemId === version.ringItemId && item.ringItemVersionId === version.ringItemVersionId && item.versionNo === version.versionNo,
  ));
}

export function readFinalQuoteWrite(payload: unknown, orderId: string, quoteId: string, items: VersionBinding[], personalized = false) {
  const row = writeResponse.safeParse(payload).data?.data;
  if (!row || row.orderId !== orderId || row.quoteId !== quoteId || !sameVersions(row.items, items)) return null;
  if (personalized ? [finalQuoteAwaitingConfirmation, finalQuoteAwaitingP1].includes(row.nextOrderStatus)
    : row.nextOrderStatus === finalQuoteAwaitingP2) return null;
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
