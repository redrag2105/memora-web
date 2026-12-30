import { z } from "zod";
import { canStartOrderClaim } from "./account-claim-submission.ts";
import { designPreviewSchema } from "./catalog/design-thumbnail.ts";
import { accountQuoteSummarySchema, readOrderQuotes } from "./account-order-quote.ts";
import {
  accountOrdersPageSchema, fulfillmentModeChangeSchema, orderCancellationStatusSchema, orderDesignIdsSchema, orderListLimit, orderListStatusSchema, orderProductionWaitSchema,
  orderRingDisplay, readAccountOrderDetail, readOrderRings, type OrderListStatus,
} from "./account-orders.ts";

export const guestOrderAccessChanged = "guest-order-access-changed";
export function openGuestOrderChannel() {
  return typeof BroadcastChannel === "function" ? new BroadcastChannel("memora-guest-orders") : null;
}

const id = z.uuid().transform((value) => value.toLowerCase());
const boundedNumber = (max: number) => z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).pipe(z.int().max(max));
const selection = z.union([
  z.strictObject({ history: z.literal("complete") }),
  z.strictObject({ designOrders: orderDesignIdsSchema }),
  z.strictObject({ page: boundedNumber(999999).optional().default(1), status: orderListStatusSchema.optional() }),
  z.strictObject({ order: id }),
  z.strictObject({ order: id, pickup: z.literal("status") }),
  z.strictObject({ order: id, production: z.literal("authorization") }),
  z.strictObject({ order: id, invoice: z.literal("summary") }),
  z.strictObject({ order: id, payments: z.literal("history") }),
  z.strictObject({ order: id, payment: id }),
  z.strictObject({ order: id, receipt: id }),
  z.strictObject({ order: id, receipt: id.optional(), download: z.literal("pdf") }),
  z.strictObject({ order: id, quote: id, quoteVersion: boundedNumber(2147483647) }),
]);
const date = z.iso.datetime({ offset: true });
const label = z.string().min(1).max(500);
const guestRingArtwork = z.object({ itemNo: z.int().min(1), templateName: label,
  materialName: label.optional(), preview: designPreviewSchema.optional().catch(undefined),
  targetSize: z.number().positive().optional().catch(undefined),
});
const guestRing = guestRingArtwork.extend({
  claimTarget: z.object({ ringItemId: id, versionId: id }).optional(),
});
const orderSummary = accountOrdersPageSchema.shape.orders.element;
const guestOrderSummary = orderSummary.extend({ totalAmount: orderSummary.shape.totalAmount.default(null) });
const pagination = accountOrdersPageSchema.omit({ orders: true });
const guestListResponse = z.object({
  statusCode: z.literal(200), data: z.array(guestOrderSummary).max(orderListLimit), meta: pagination,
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

export const guestOrdersPageSchema = pagination.extend({ orders: z.array(guestOrderSummary).max(orderListLimit) });
export type GuestOrdersPage = z.infer<typeof guestOrdersPageSchema>;
export const guestOrderArtworkSchema = z.object({ id, rings: z.array(guestRingArtwork).min(1) });
export const guestOrderArtworkListSchema = z.array(guestOrderArtworkSchema).max(orderListLimit);
export type GuestOrderArtwork = z.infer<typeof guestOrderArtworkSchema>;
export const guestInvoiceViewSchema = z.object({
  orderId: id,
  invoice: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value: invoiceSummary }),
    z.object({ state: z.literal("not-issued") }),
  ]),
});
export const guestOrderViewSchema = z.object({
  order: z.object({ depositVerified: z.boolean().optional(), id, orderNo: label, status: label, createdAt: date, updatedAt: date, fulfillmentMode: label.nullish(),
    productTotal: z.int().positive().optional(), estimatedDeliveryFee: z.int().nonnegative().optional().catch(undefined),
    productionWait: orderProductionWaitSchema.optional(), fulfillmentModeChange: fulfillmentModeChangeSchema.optional(),
  }),
  cancellation: orderCancellationStatusSchema.optional(),
  rings: z.array(guestRing).min(1),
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
    rings: rings.map((ring) => {
      const { itemNo, templateName, materialName, targetSize, preview } = orderRingDisplay(ring);
      return { itemNo, templateName, ...(materialName && { materialName }), ...(targetSize !== undefined && { targetSize }), ...(preview && { preview }),
        ...(canStartOrderClaim(detail.order) && { claimTarget: { ringItemId: ring.id, versionId: ring.currentVersionId } }),
      };
    }),
    references: rings.map(({ id, itemNo }) => ({ id, itemNo })),
  };
}

export function readGuestQuotes(payload: unknown, orderId: string) {
  return readOrderQuotes(payload, orderId, true);
}

export function readGuestInvoice(payload: unknown, order: { id: string; orderNo: string }) {
  const { data: { orderId, orderNo, ...summary } } = invoiceResponse.parse(payload);
  if (orderId !== order.id || orderNo !== order.orderNo ||
      summary.remainingAmount !== Math.max(0, Math.round(summary.totalAmount) - summary.totalPaidAmount)) {
    throw new Error("Unexpected guest invoice");
  }
  return summary;
}
