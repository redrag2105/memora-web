import { z } from "zod";
import { orderSelectionLimit } from "./catalog/order-selection.ts";
import { finalQuoteRejectionDetails } from "./final-quote-rejection.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const reference = z.string().min(1).max(120);
const amount = z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const date = z.iso.datetime({ offset: true });
const publishedStatuses = z.enum([
  "ISSUED", "PUBLISHED", "ACTIVE", "CONFIRMED", "ACCEPTED", "REJECTED", "SUPERSEDED", "EXPIRED", "INVALIDATED",
]);
const requiresIssueDate = new Set(["ACTIVE", "SUPERSEDED", "EXPIRED", "INVALIDATED"]);
const issuedAt = z.preprocess((value) => value === "" ? undefined : value, date.nullish());
const quoteDataSchema = z.object({
  id, quoteNo: reference, quoteType: reference, versionNo: z.int().positive(), status: publishedStatuses,
  subtotalAmount: amount.nonnegative().default(0), deliveryAmount: amount.nonnegative().default(0), adjustmentAmount: amount.default(0),
  totalAmount: amount.nonnegative(), currency: z.string().regex(/^[A-Z]{3}$/), createdAt: date, issuedAt,
});
export const accountQuoteSummarySchema = quoteDataSchema.refine((quote) =>
  !requiresIssueDate.has(quote.status) || Boolean(quote.issuedAt));
export type AccountQuoteSummary = z.infer<typeof accountQuoteSummarySchema>;

const priceLineSchema = z.object({
  componentType: reference,
  description: z.string().max(500).nullish(),
  quantity: z.number().positive(),
  unitAmount: amount.default(0),
  lineAmount: amount.default(0),
  gemstone: z.object({
    gemstoneOptionId: id, optionName: z.string().trim().min(1).max(300),
    slotNumber: z.int().positive().optional(), slotNumbers: z.array(z.int().positive()).max(50).optional(),
    certifiedGemstoneId: id.optional(), certificateNumber: reference.optional(),
  }).nullish().catch(undefined),
  maintenancePlan: z.object({
    planCode: reference, policyVersion: reference,
    coveredServices: z.array(reference).default([]), excludedServices: z.array(reference).default([]),
    maxCompletedBenefits: z.int().nonnegative().default(0), periodMonths: z.int().nonnegative().default(0),
  }).nullish(),
});
const priceLines = z.array(priceLineSchema.extend({
  ringItemId: z.union([id, z.literal(""), z.null()]).optional(),
}));
export function quoteGemstoneDetails(stone: NonNullable<z.infer<typeof priceLineSchema>["gemstone"]>) {
  const slots = stone.slotNumber ? [stone.slotNumber] : stone.slotNumbers ?? [];
  return [slots.length ? `Slot${slots.length > 1 ? "s" : ""} ${slots.join(", ")}` : undefined,
    stone.certificateNumber ? `Certificate ${stone.certificateNumber}` : undefined].filter(Boolean).join(" · ");
}
const quoteRows = z.array(z.looseObject({ status: reference }));
const listResponse = z.object({
  statusCode: z.literal(200),
  data: z.union([z.object({ orderId: id, quotes: quoteRows.default([]) }), quoteRows]),
});
const detailResponse = z.object({ statusCode: z.literal(200), data: z.looseObject({ status: reference, orderId: id.optional() }) });
export const accountQuoteDetailSchema = z.object({
  quote: accountQuoteSummarySchema,
  lines: z.array(priceLineSchema.extend({ ringNumber: z.int().min(1).max(orderSelectionLimit).optional() })),
  rejection: finalQuoteRejectionDetails.optional(),
});

function isPublishedQuote(status: string, issueTimestamp: unknown) {
  return publishedStatuses.safeParse(status).success &&
    (!requiresIssueDate.has(status) || date.safeParse(issueTimestamp).success);
}

function readPublishedQuoteRows(payload: unknown, orderId: string, requireOrderId: boolean) {
  const { data } = listResponse.parse(payload);
  if (Array.isArray(data) ? requireOrderId : data.orderId !== orderId) {
    throw new Error(requireOrderId ? "Unexpected guest order quotes" : "Unexpected order quotes");
  }
  const quotes = (Array.isArray(data) ? data : data.quotes).filter((row) => isPublishedQuote(row.status, row.issuedAt))
    .map((row) => ({ row, summary: accountQuoteSummarySchema.parse(row) }));
  if (new Set(quotes.map(({ summary }) => summary.id)).size !== quotes.length) throw new Error("Duplicate order quotes");
  return quotes;
}

export function readOrderQuotes(payload: unknown, orderId: string, requireOrderId = false) {
  return readPublishedQuoteRows(payload, orderId, requireOrderId).map(({ summary }) => summary);
}

export function readPublishedOrderQuote(
  payload: unknown, selected: AccountQuoteSummary, rings: readonly { id: string; itemNo: number }[], orderId?: string,
) {
  const { data } = detailResponse.parse(payload);
  if ((data.orderId && orderId && data.orderId !== orderId) || !isPublishedQuote(data.status, data.issuedAt)) return null;
  const quote = accountQuoteSummarySchema.parse(data);
  if (quote.id !== selected.id || quote.versionNo !== selected.versionNo || quote.quoteNo !== selected.quoteNo ||
      quote.quoteType !== selected.quoteType || quote.currency !== selected.currency ||
      quote.totalAmount !== selected.totalAmount || quote.subtotalAmount !== selected.subtotalAmount ||
      quote.deliveryAmount !== selected.deliveryAmount || quote.adjustmentAmount !== selected.adjustmentAmount) return null;
  const ringNumbers = new Map(rings.map((ring) => [ring.id.toLowerCase(), ring.itemNo]));
  const lines = priceLines.parse(data.items === undefined ? [] : data.items).map(({ ringItemId, ...line }) => {
    if (!ringItemId) return line;
    const ringNumber = ringNumbers.get(ringItemId);
    if (ringNumber === undefined) throw new Error("Quote line belongs to an unrelated ring");
    return { ...line, ringNumber };
  });
  const recordedRejection = quote.quoteType === "FINAL" && quote.status === "REJECTED"
    ? finalQuoteRejectionDetails.safeParse({ reason: data.rejectionReason, rejectedAt: data.rejectedAt }).data : undefined;
  const rejection = recordedRejection && Date.parse(recordedRejection.rejectedAt) >= Date.parse(quote.issuedAt ?? quote.createdAt)
    ? recordedRejection : undefined;
  return accountQuoteDetailSchema.parse({ quote, lines, ...(rejection && { rejection }) });
}

export async function loadOrderQuote(read: (path: string) => Promise<unknown>, {
  orderId, quoteId, version, rings, source, requireListOrderId = false,
}: {
  orderId: string; quoteId: string; version: number; rings: readonly { id: string; itemNo: number }[];
  source: "display" | "confirmation"; requireListOrderId?: boolean;
}) {
  const path = `/orders/${orderId}/quotes`;
  const selected = readPublishedQuoteRows(await read(path), orderId, requireListOrderId)
    .find(({ summary }) => summary.id === quoteId && summary.versionNo === version);
  if (!selected) return null;
  const { row, summary } = selected;
  if (row.orderId !== undefined && id.parse(row.orderId) !== orderId) throw new Error("Unexpected order quote");

  // Both endpoints use FullQuoteDetail. Older lists can omit the line items entirely.
  const quotePayload = source === "display" && row.items !== undefined
    ? { statusCode: 200, data: row } : await read(`${path}/${quoteId}`);
  return { quotePayload, detail: readPublishedOrderQuote(quotePayload, summary, rings, orderId) };
}
