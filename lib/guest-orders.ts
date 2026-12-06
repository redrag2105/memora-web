import { z } from "zod";
import { accountQuoteSummarySchema, readOrderQuotes, readPublishedOrderQuote } from "./account-order-quote.ts";
import {
  accountOrdersPageSchema, orderCancellationStatusSchema, orderListStatusSchema, readAccountOrderDetail, readOrderRings, type OrderListStatus,
} from "./account-orders.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const boundedNumber = (max: number) => z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).pipe(z.int().max(max));
const selection = z.union([
  z.strictObject({ page: boundedNumber(999999).optional().default(1), status: orderListStatusSchema.optional() }),
  z.strictObject({ order: id }),
  z.strictObject({ order: id, pickup: z.literal("status") }),
  z.strictObject({ order: id, invoice: z.literal("summary") }),
  z.strictObject({ order: id, payments: z.literal("history") }),
  z.strictObject({ order: id, payment: id }),
  z.strictObject({ order: id, receipt: id }),
  z.strictObject({ order: id, receipt: id.optional(), download: z.literal("pdf") }),
  z.strictObject({ order: id, quote: id, quoteVersion: boundedNumber(2147483647) }),
]);
const date = z.iso.datetime({ offset: true });
const label = z.string().min(1).max(500);
const guestRing = z.object({ itemNo: z.int().min(1).max(2), templateName: label });
const quoteOrder = z.object({ data: z.object({ orderId: id }) });
const optionalQuoteOrder = z.object({ data: z.object({ orderId: id.optional() }) });
const orderSummary = accountOrdersPageSchema.shape.orders.element;
const guestOrderSummary = orderSummary.extend({ totalAmount: orderSummary.shape.totalAmount.nullable().default(null) });
const pagination = accountOrdersPageSchema.omit({ orders: true });
const guestListResponse = z.object({
  statusCode: z.literal(200), data: z.array(guestOrderSummary).max(12), meta: pagination,
});
const money = z.number().nonnegative().max(Number.MAX_SAFE_INTEGER);
const invoiceSummary = z.object({
  invoiceNo: z.string().min(1).max(120), issuedAt: date, currency: z.string().regex(/^[A-Z]{3}$/),
  totalAmount: money, totalPaidAmount: money, remainingAmount: money,
});
// Commerce serializes invoice amounts as proto3 doubles, whose zero defaults may be omitted.
const invoiceResponse = z.object({
  statusCode: z.literal(200),
  data: invoiceSummary.extend({
    orderId: id, orderNo: label, totalAmount: money.default(0), totalPaidAmount: money.default(0), remainingAmount: money.default(0),
  }),
});

export const guestOrdersPageSchema = pagination.extend({ orders: z.array(guestOrderSummary).max(12) });
export type GuestOrdersPage = z.infer<typeof guestOrdersPageSchema>;
export const guestInvoiceViewSchema = z.object({
  orderId: id,
  invoice: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value: invoiceSummary }),
    z.object({ state: z.literal("not-issued") }),
  ]),
});
export const guestOrderViewSchema = z.object({
  order: z.object({ id, orderNo: label, status: label, createdAt: date, updatedAt: date, fulfillmentMode: label.nullish() }),
  cancellation: orderCancellationStatusSchema.optional(),
  rings: z.array(guestRing).min(1).max(2),
  invoiceAvailable: z.literal(true).optional(),
  storeHandoverStatusAvailable: z.literal(true).optional(),
  paymentsAvailable: z.literal(true).optional(),
  quotes: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value: z.array(accountQuoteSummarySchema) }),
    z.object({ state: z.literal("unavailable") }),
  ]),
});
export type GuestOrderView = z.infer<typeof guestOrderViewSchema>;

export function guestOrderQuery(raw: Record<string, unknown>) {
  return selection.safeParse(raw).data;
}

export function readGuestOrderPage(payload: unknown, page: number, status?: OrderListStatus) {
  const { data, meta } = guestListResponse.parse(payload);
  if (meta.page !== page || (data.length > 0 && page > meta.totalPages) ||
      (status && data.some((order) => order.status !== status)) ||
      new Set(data.map(({ id }) => id.toLowerCase())).size !== data.length) throw new Error("Unexpected guest order page");
  return { ...meta, orders: data };
}

export function readGuestOrder(payload: unknown, orderId: string) {
  const detail = readAccountOrderDetail(payload, orderId);
  if (!detail) return null;
  const rings = readOrderRings(payload);
  if (!rings.length || rings.some(({ personalizationPackage }) => personalizationPackage !== "NONE")) return null;
  return {
    order: detail.order,
    ...(detail.cancellation && { cancellation: detail.cancellation }),
    rings: rings.map(({ itemNo, templateName }) => ({ itemNo, templateName })),
    references: rings.map(({ id, itemNo }) => ({ id, itemNo })),
  };
}

export function readGuestQuotes(payload: unknown, orderId: string) {
  if (quoteOrder.parse(payload).data.orderId !== orderId) throw new Error("Unexpected guest order quotes");
  return readOrderQuotes(payload, orderId);
}

export function readGuestInvoice(payload: unknown, order: { id: string; orderNo: string }) {
  const { data: { orderId, orderNo, ...summary } } = invoiceResponse.parse(payload);
  if (orderId !== order.id || orderNo !== order.orderNo ||
      summary.remainingAmount !== Math.max(0, Math.round(summary.totalAmount) - summary.totalPaidAmount)) {
    throw new Error("Unexpected guest invoice");
  }
  return summary;
}

export async function readGuestQuote(
  quotes: ReturnType<typeof readGuestQuotes>, load: () => Promise<unknown>, orderId: string,
  quoteId: string, version: number, rings: readonly { id: string; itemNo: number }[],
) {
  const selected = quotes.find(({ id, versionNo }) => id === quoteId && versionNo === version);
  if (!selected) return null;
  const payload = await load();
  const { data } = optionalQuoteOrder.parse(payload);
  // The deployed quote DTO omits orderId. The exact order path and its fresh quote list supply the binding.
  if (data.orderId && data.orderId !== orderId) return null;
  const detail = readPublishedOrderQuote(payload, selected, rings);
  return detail && { detail, quotePayload: payload };
}
