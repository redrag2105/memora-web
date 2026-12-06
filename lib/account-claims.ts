import { z } from "zod";

export const claimPageSize = 12;
export const claimPageNumber = z.int().min(1).max(2_147_483_647);
const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const reference = z.string().min(1).max(120);
export const claimStatus = z.enum([
  "DRAFT", "SUBMITTED", "TRIAGE_PENDING", "INSPECTION_REQUIRED", "DECISION_PENDING",
  "RESOLUTION_IN_PROGRESS", "READY_FOR_RETURN", "CLOSED", "REJECTED", "CANCELLED",
]);
export type ClaimStatus = z.infer<typeof claimStatus>;
const claimSummary = z.object({
  claimId: id,
  claimNo: reference,
  claimType: z.enum(["WARRANTY", "MAINTENANCE", "RETURN"]),
  status: claimStatus,
  submittedAt: date,
});
const summaryProof = claimSummary.extend({ orderId: id, ringItemId: id });
const pagination = z.object({ page: claimPageNumber, totalPages: z.int().nonnegative() });
const timeline = z.array(z.object({ status: claimStatus, occurredAt: date }));
const quoteStatus = z.enum(["ISSUED", "ACCEPTED", "EXPIRED", "REJECTED", "SUPERSEDED", "CANCELLED", "INVALIDATED"]);
const publicQuote = z.object({
  id,
  quoteNo: reference,
  versionNo: z.int().positive(),
  status: quoteStatus,
  totalAmount: z.number().min(0).max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[A-Z]{3}$/),
  issuedAt: date,
  validUntil: date.optional(),
  acceptedAt: date.optional(),
});
const vndAmount = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const quoteReviewLine = z.object({
  id,
  description: z.string().trim().min(1).max(1000),
  quantity: z.number().positive().max(1_000_000),
  unitAmount: vndAmount,
  lineAmount: vndAmount,
});
const quoteReviewTerms = z.object({
  quoteId: id,
  ringItemId: id,
  subtotalAmount: vndAmount,
  deliveryAmount: vndAmount,
  adjustmentAmount: z.int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  items: z.array(quoteReviewLine).min(1).max(30),
});
const quoteSnapshot = z.string().regex(/^[a-f0-9]{64}$/);
const quoteReview = z.object({ terms: quoteReviewTerms, snapshot: quoteSnapshot });
export const claimQuoteAcceptanceInput = z.strictObject({
  action: z.literal("acceptQuote"),
  claimId: id,
  page: claimPageNumber,
  listStatus: claimStatus.optional(),
  quoteId: id,
  snapshot: quoteSnapshot,
  confirmed: z.literal(true),
});
export const claimQuoteAcceptanceReceipt = z.object({ quoteId: id, acceptedAt: date });
export const claimEvidenceNote = z.string().trim().min(1).max(1000);
export const claimEvidenceReceipt = z.object({ evidenceId: id, createdAt: date });
export const claimEvidenceInput = z.strictObject({
  claimId: id, page: claimPageNumber, requestId: z.uuidv4().transform((value) => value.toLowerCase()), evidenceNote: claimEvidenceNote,
  listStatus: claimStatus.optional(),
});
const evidenceEntry = claimEvidenceReceipt.extend({ evidenceNote: claimEvidenceNote });
const detailFields = z.object({ handedOverAt: date, timeline, evidence: z.array(evidenceEntry).default([]) });

export const accountClaimsPageSchema = pagination.extend({ claims: z.array(claimSummary).max(claimPageSize) });
export const accountClaimViewSchema = z.object({
  detail: detailFields.extend({ summary: claimSummary }),
  quotes: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), items: z.array(publicQuote), review: quoteReview.optional() }),
    z.object({ state: z.literal("unavailable") }),
  ]),
});
export type AccountClaimsPage = z.infer<typeof accountClaimsPageSchema>;
export type AccountClaimView = z.infer<typeof accountClaimViewSchema>;
export type ClaimEvidenceInput = z.infer<typeof claimEvidenceInput>;
type ClaimProof = z.infer<typeof summaryProof>;

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ statusCode: z.literal(200), data });
}

const pageResponse = envelope(z.array(summaryProof).max(claimPageSize)).extend({
  meta: pagination.extend({ limit: z.literal(claimPageSize), total: z.int().nonnegative() }),
});
const detailResponse = envelope(detailFields.extend({ summary: summaryProof }));
const quoteListResponse = envelope(z.object({
  // An empty repeated field can be omitted by the gRPC loader.
  quotes: z.array(z.looseObject({ status: reference, claimId: id.optional(), orderId: id.optional() })).default([]),
}));
const publishedQuote = publicQuote.extend({ quoteType: z.literal("SERVICE") });
const serviceQuoteWithLines = publishedQuote.extend({
  status: z.literal("ISSUED"),
  totalAmount: vndAmount,
  currency: z.literal("VND"),
  subtotalAmount: quoteReviewTerms.shape.subtotalAmount,
  deliveryAmount: quoteReviewTerms.shape.deliveryAmount,
  adjustmentAmount: quoteReviewTerms.shape.adjustmentAmount,
  items: z.array(quoteReviewLine.extend({ ringItemId: id.nullish() })).min(1).max(30),
});

export function readClaimPage(payload: unknown, page: number, status?: ClaimStatus) {
  const { data, meta } = pageResponse.parse(payload);
  const available = Math.max(0, meta.total - (page - 1) * claimPageSize);
  if (meta.page !== page || meta.totalPages !== Math.ceil(meta.total / claimPageSize) ||
      data.length !== Math.min(claimPageSize, available) || new Set(data.map(({ claimId }) => claimId)).size !== data.length ||
      (status !== undefined && data.some((row) => row.status !== status))) {
    throw new Error("Unexpected claim page");
  }
  return { proofs: data, page, totalPages: meta.totalPages };
}

export function discloseClaimsPage({ proofs, page, totalPages }: ReturnType<typeof readClaimPage>): AccountClaimsPage {
  return { claims: proofs.map((summary) => claimSummary.parse(summary)), page, totalPages };
}

export function readClaimDetail(payload: unknown, selected: ClaimProof) {
  const { summary, ...detail } = detailResponse.parse(payload).data;
  if (summary.claimId !== selected.claimId || summary.orderId !== selected.orderId ||
      summary.ringItemId !== selected.ringItemId || summary.claimNo !== selected.claimNo) return null;
  return { summary: claimSummary.parse(summary), ...detail };
}

export function canAddClaimEvidence(status: string) {
  return status === "SUBMITTED" || status === "TRIAGE_PENDING";
}

export function readClaimEvidenceReceipt(payload: unknown, requestId: string) {
  const { data } = z.object({ statusCode: z.literal(201), data: claimEvidenceReceipt }).parse(payload);
  if (data.evidenceId !== requestId) throw new Error("Unexpected claim evidence receipt");
  return data;
}

export function readClaimQuotes(payload: unknown, selected: ClaimProof) {
  const { quotes } = quoteListResponse.parse(payload).data;
  // c12ca68's protobuf omits parents. If the HTTP shape carries them, require exact IDs.
  const published = quotes.flatMap((quote) => {
    if ((quote.claimId !== undefined && quote.claimId !== selected.claimId) ||
        (quote.orderId !== undefined && quote.orderId !== selected.orderId)) throw new Error("Unexpected claim quote");
    if (!quoteStatus.safeParse(quote.status).success || !quote.issuedAt) return [];
    const service = publishedQuote.parse(quote);
    return [publicQuote.parse(service)];
  });
  if (new Set(published.map(({ id }) => id)).size !== published.length) throw new Error("Duplicate claim quote");
  return published;
}

export function canReviewClaimQuote({ claimType, status }: { claimType: string; status: string }) {
  return claimType === "MAINTENANCE" && status === "DECISION_PENDING";
}

export function readClaimQuoteReview(payload: unknown, claim: ClaimProof, now: number) {
  const candidates = quoteListResponse.safeParse(payload);
  if (!candidates.success) return null;
  const serviceCandidates = candidates.data.data.quotes.filter((quote) => quote.status !== "DRAFT");
  const versions = z.array(z.object({ versionNo: z.int().positive() })).safeParse(serviceCandidates);
  if (!versions.success || !versions.data.length) return null;
  const latestVersion = Math.max(...versions.data.map(({ versionNo }) => versionNo));
  const newest = serviceCandidates.filter((quote) => quote.versionNo === latestVersion);
  if (newest.length !== 1) return null;

  const [candidate] = newest;
  if ((candidate.claimId !== undefined && candidate.claimId !== claim.claimId) ||
      (candidate.orderId !== undefined && candidate.orderId !== claim.orderId)) return null;
  const selected = serviceQuoteWithLines.safeParse(candidate);
  if (!selected.success) return null;
  const { items, subtotalAmount, deliveryAmount, adjustmentAmount, ...quote } = selected.data;
  if (quote.validUntil && Date.parse(quote.validUntil) <= now) return null;
  if (items.some((line) => line.ringItemId && line.ringItemId !== claim.ringItemId) ||
      new Set(items.map((line) => line.id)).size !== items.length ||
      items.reduce((sum, line) => sum + BigInt(line.lineAmount), BigInt(0)) !== BigInt(subtotalAmount) ||
      BigInt(subtotalAmount) + BigInt(deliveryAmount) + BigInt(adjustmentAmount) !== BigInt(quote.totalAmount)) return null;

  const terms = quoteReviewTerms.parse({
    quoteId: quote.id, ringItemId: claim.ringItemId, subtotalAmount, deliveryAmount, adjustmentAmount, items,
  });
  return { terms, quote: publicQuote.parse(quote) };
}

export function readClaimQuoteAcceptanceReceipt(payload: unknown, quoteId: string) {
  const { data } = z.object({
    statusCode: z.union([z.literal(200), z.literal(201)]),
    data: claimQuoteAcceptanceReceipt.extend({ success: z.literal(true), status: z.literal("ACCEPTED") }),
  }).parse(payload);
  if (data.quoteId !== quoteId) throw new Error("Unexpected quote acceptance receipt");
  return claimQuoteAcceptanceReceipt.parse(data);
}
