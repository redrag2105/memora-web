import { z } from "zod";

export type ClaimAudience = "account" | "guest";
export const claimWorkspacePath = (audience: ClaimAudience) => audience === "guest" ? "/api/guest/orders/claims" : "/api/account/claims";
export const claimPageHref = (audience: ClaimAudience) => audience === "guest" ? "/account/claims?view=guest" : "/account/claims";
import { claimPhotoLimit, claimUploadTicket } from "./account-claim-photos.ts";

export const claimPageSize = 12;
export const claimPageNumber = z.int().min(1).max(2_147_483_647);
const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const reference = z.string().min(1).max(120);
export const claimStatus = z.enum([
  "DRAFT", "SUBMITTED", "TRIAGE_PENDING", "INSPECTION_REQUIRED", "DECISION_PENDING",
  "NEED_MORE_INFO", "RESOLUTION_IN_PROGRESS", "READY_FOR_RETURN", "CLOSED", "REJECTED", "CANCELLED",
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
const quoteStatus = z.enum(["ISSUED", "ACCEPTED", "EXPIRED", "REJECTED", "DECLINED", "SUPERSEDED", "CANCELLED", "INVALIDATED"]);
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
const serviceQuoteBalance = z.object({
  paidAmount: vndAmount,
  carriedOverAmount: vndAmount,
  amountDue: vndAmount,
  pendingRefundAmount: vndAmount,
}).refine(({ paidAmount, carriedOverAmount, pendingRefundAmount }) =>
  carriedOverAmount <= paidAmount && pendingRefundAmount <= paidAmount);
const claimQuoteEntry = publicQuote.extend({ balance: serviceQuoteBalance.optional() });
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
  balance: serviceQuoteBalance.optional(),
});
const reviewSnapshot = z.string().regex(/^[a-f0-9]{64}$/);
const quoteReview = z.object({ terms: quoteReviewTerms, snapshot: reviewSnapshot });
export const claimQuoteAcceptanceInput = z.strictObject({
  action: z.literal("acceptQuote"),
  claimId: id,
  page: claimPageNumber,
  listStatus: claimStatus.optional(),
  quoteId: id,
  snapshot: reviewSnapshot,
  confirmed: z.literal(true),
});
export const claimQuoteAcceptanceReceipt = z.object({ quoteId: id, acceptedAt: date });
const claimCancellationReview = z.object({ snapshot: reviewSnapshot });
export const claimCancellationInput = z.strictObject({
  ...claimCancellationReview.shape,
  action: z.literal("cancelClaim"),
  claimId: id,
  page: claimPageNumber,
  listStatus: claimStatus.optional(),
  requestId: z.uuidv4().transform((value) => value.toLowerCase()),
  confirmed: z.literal(true),
});
export const claimCancellationReceipt = z.object({ claimId: id, status: z.literal("CANCELLED"), cancelledAt: date });
export type ClaimCancellationReceipt = z.infer<typeof claimCancellationReceipt>;
export const claimEvidenceNote = z.string().trim().min(1).max(1000);
export const claimEvidenceReceipt = z.object({ evidenceId: id, createdAt: date });
export const claimPhotoAttachment = z.strictObject({
  action: z.literal("attachPhotos"), claimId: id, page: claimPageNumber, listStatus: claimStatus.optional(),
  requestId: z.uuidv4().transform((value) => value.toLowerCase()), evidenceNote: claimEvidenceNote.optional(),
  tickets: z.array(claimUploadTicket).min(1).max(claimPhotoLimit).refine((tickets) => new Set(tickets).size === tickets.length),
});
export const claimEvidenceInput = z.strictObject({
  claimId: id, page: claimPageNumber, requestId: z.uuidv4().transform((value) => value.toLowerCase()), evidenceNote: claimEvidenceNote,
  listStatus: claimStatus.optional(),
});
const evidenceEntry = claimEvidenceReceipt.extend({ evidenceNote: claimEvidenceNote });
const detailFields = z.object({
  handedOverAt: date, timeline, evidence: z.array(evidenceEntry).default([]),
  requiredInfo: z.string().trim().min(1).max(1000).optional().catch(undefined),
  estimatedCompletionDate: z.iso.date().nullish().catch(undefined),
});

export const accountClaimsPageSchema = pagination.extend({ claims: z.array(claimSummary).max(claimPageSize) });
const planCode = z.enum(["POLISHING_3Y", "LIFETIME_POLISHING"]);
const planPeriod = z.object({
  startsAt: date, endsAt: date, used: z.int().nonnegative(), limit: z.int().positive(),
}).refine(({ startsAt, endsAt }) => Date.parse(startsAt) < Date.parse(endsAt));
const maintenanceCoverage = z.object({
  coveredServices: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{0,79}$/)).max(40),
  excludedServices: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{0,79}$/)).max(40),
  availableVisits: z.int().nonnegative().optional(),
});
const claimEligibility = z.object({
  warranty: z.object({ until: date, coveredAtSubmission: z.boolean().default(false) }),
  directReturn: z.object({ until: date, openAtSubmission: z.boolean().default(false) }),
  plan: z.object({
    planCode, usableAtSubmission: z.boolean().default(false),
    status: z.enum(["PENDING", "ACTIVE", "SUSPENDED", "CANCELLED", "EXPIRED"]).optional().catch(undefined),
    endsAt: date.nullish().catch(undefined),
    currentPeriod: planPeriod.nullish().catch(undefined),
    coverage: maintenanceCoverage.optional(),
  }).nullable(),
});
export const accountClaimEligibilitySchema = z.object({ claimId: id, eligibility: claimEligibility });
export const accountClaimViewSchema = z.object({
  detail: detailFields.extend({ summary: claimSummary, photoEvidence: z.array(claimEvidenceReceipt.extend({
    count: z.int().positive().max(claimPhotoLimit),
  })).optional() }),
  cancellation: claimCancellationReview.optional(),
  quotes: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), items: z.array(claimQuoteEntry), review: quoteReview.optional() }),
    z.object({ state: z.literal("unavailable") }),
  ]),
});
export type AccountClaimsPage = z.infer<typeof accountClaimsPageSchema>;
export type AccountClaimView = z.infer<typeof accountClaimViewSchema>;
export type ClaimEvidenceInput = z.infer<typeof claimEvidenceInput>;
export type ClaimProof = z.infer<typeof summaryProof>;

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ statusCode: z.literal(200), data });
}

const pageResponse = envelope(z.array(summaryProof).max(claimPageSize)).extend({
  meta: pagination.extend({ limit: z.literal(claimPageSize), total: z.int().nonnegative() }),
});
const upstreamEvidence = z.array(claimEvidenceReceipt.extend({
  evidenceNote: z.string().trim().max(1000).default(""),
  photos: z.array(z.object({ uploadId: id })).max(claimPhotoLimit).default([]),
}).refine(({ evidenceNote, photos }) => Boolean(evidenceNote || photos.length) &&
  new Set(photos.map(({ uploadId }) => uploadId)).size === photos.length)).default([]);
const detailResponse = envelope(detailFields.extend({ summary: summaryProof, evidence: upstreamEvidence }));
const quoteListResponse = envelope(z.object({
  // An empty repeated field can be omitted by the gRPC loader.
  quotes: z.array(z.looseObject({ status: reference, claimId: id.optional(), orderId: id.optional() })).default([]),
}));
const publishedQuote = publicQuote.extend({ quoteType: z.literal("SERVICE") });
const quoteHistoryEntry = publishedQuote.pick({ id: true, quoteType: true, versionNo: true, status: true, acceptedAt: true });
const serviceQuoteWithLines = publishedQuote.extend({
  status: z.enum(["ISSUED", "ACCEPTED"]),
  totalAmount: vndAmount,
  currency: z.literal("VND"),
  subtotalAmount: quoteReviewTerms.shape.subtotalAmount,
  deliveryAmount: quoteReviewTerms.shape.deliveryAmount.default(0),
  adjustmentAmount: quoteReviewTerms.shape.adjustmentAmount.default(0),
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
  const detail = readOwnedClaim(payload, selected.claimId);
  if (!detail || !matchesClaimSelection(detail.summary, selected)) return null;
  const { evidencePhotos, ...safe } = detail;
  const photoEvidence = evidencePhotos.map(({ evidenceId, createdAt, uploads }) => ({ evidenceId, createdAt, count: uploads.length }));
  return { ...safe, summary: claimSummary.parse(detail.summary), ...(photoEvidence.length && { photoEvidence }) };
}

export function readOwnedClaim(payload: unknown, claimId: string) {
  const { summary, evidence, requiredInfo, ...detail } = detailResponse.parse(payload).data;
  if (summary.claimId !== claimId) return null;
  if (new Set(evidence.map(({ evidenceId }) => evidenceId)).size !== evidence.length) throw new Error("Duplicate claim evidence");
  return { ...detail, summary, ...(summary.status === "NEED_MORE_INFO" && requiredInfo && { requiredInfo }),
    evidence: evidence.filter(({ evidenceNote }) => evidenceNote !== "").map((item) => evidenceEntry.parse(item)),
    evidencePhotos: evidence.filter(({ photos }) => photos.length).map(({ evidenceId, createdAt, evidenceNote, photos }) =>
      ({ evidenceId, createdAt, evidenceNote, uploads: photos.map(({ uploadId }) => uploadId).sort() })),
  };
}

export function matchesClaimSelection(summary: ClaimProof, selected: ClaimProof) {
  return summary.claimId === selected.claimId && summary.orderId === selected.orderId &&
    summary.ringItemId === selected.ringItemId && summary.claimNo === selected.claimNo;
}

export function canCancelClaim(status: ClaimStatus) {
  return status === "SUBMITTED" || status === "TRIAGE_PENDING" || status === "DECISION_PENDING" || status === "NEED_MORE_INFO";
}

export function readClaimCancellationReceipt(payload: unknown, claimId: string) {
  const data = envelope(claimCancellationReceipt).parse(payload).data;
  if (data.claimId !== claimId) throw new Error("Unexpected claim cancellation receipt");
  return data;
}

export function readClaimCancellationState({ summary, timeline }: Pick<AccountClaimView["detail"], "summary" | "timeline">) {
  const last = timeline.at(-1);
  if (summary.status !== "CANCELLED" || last?.status !== "CANCELLED") return null;
  return { claimId: summary.claimId, status: "CANCELLED" as const, cancelledAt: last.occurredAt };
}

export function readClaimEligibility(payload: unknown, expectedHandover: string) {
  const { data: { handedOverAt, ...eligibility } } = envelope(claimEligibility.extend({ handedOverAt: date })).parse(payload);
  const handover = Date.parse(handedOverAt);
  if (handover !== Date.parse(expectedHandover) || [eligibility.warranty, eligibility.directReturn].some(({ until }) => Date.parse(until) < handover)) {
    throw new Error("Unexpected claim eligibility.");
  }
  return eligibility;
}

const serviceEligibilityResponse = envelope(maintenanceCoverage.omit({ availableVisits: true }).extend({
  claimId: id, ringItemId: id,
  plan: z.object({ planCode, ringItemId: id }),
  periodStartsAt: date.optional(), periodEndsAt: date.optional(),
  maxBenefits: z.int().positive().optional(), remaining: z.int().nonnegative().default(0),
}));

export function readClaimMaintenanceCoverage(payload: unknown, claim: ClaimProof, plan: NonNullable<z.output<typeof claimEligibility>["plan"]>) {
  const data = serviceEligibilityResponse.safeParse(payload).data?.data;
  if (!data || data.claimId !== claim.claimId || data.ringItemId !== claim.ringItemId ||
      data.plan.ringItemId !== claim.ringItemId || data.plan.planCode !== plan.planCode) return undefined;
  const { coveredServices, excludedServices } = data;
  const period = plan.currentPeriod;
  const availableVisits = period && data.periodStartsAt && data.periodEndsAt &&
    Date.parse(data.periodStartsAt) === Date.parse(period.startsAt) && Date.parse(data.periodEndsAt) === Date.parse(period.endsAt) &&
    data.maxBenefits === period.limit && data.remaining <= period.limit ? data.remaining : undefined;
  return { coveredServices, excludedServices, availableVisits };
}

export function canAddClaimEvidence(status: string) {
  return status === "SUBMITTED" || status === "TRIAGE_PENDING" || status === "NEED_MORE_INFO";
}

export function readClaimEvidenceReceipt(payload: unknown, requestId: string) {
  const { data } = z.object({ statusCode: z.literal(201), data: claimEvidenceReceipt }).parse(payload);
  if (data.evidenceId !== requestId) throw new Error("Unexpected claim evidence receipt");
  return data;
}

export function readClaimQuotes(payload: unknown, selected: ClaimProof) {
  const { quotes } = quoteListResponse.parse(payload).data;
  // c12ca68's protobuf omits parents. If the HTTP shape carries them, require exact IDs.
  const versions = quotes.filter(({ status }) => status !== "DRAFT")
    .map((quote) => publicQuote.shape.versionNo.safeParse(quote.versionNo).data);
  const latest = versions.length > 0 && versions.every((version) => version !== undefined) ? Math.max(...versions) : undefined;
  const hasUniqueLatest = latest !== undefined && versions.filter((version) => version === latest).length === 1;
  const published = quotes.flatMap((quote) => {
    if ((quote.claimId !== undefined && quote.claimId !== selected.claimId) ||
        (quote.orderId !== undefined && quote.orderId !== selected.orderId)) throw new Error("Unexpected claim quote");
    if (!quoteStatus.safeParse(quote.status).success || !quote.issuedAt) return [];
    const service = publishedQuote.parse(quote);
    const canShowBalance = hasUniqueLatest && service.versionNo === latest && service.currency === "VND" &&
      (service.status === "ACCEPTED" || service.status === "DECLINED" ||
        (service.status === "ISSUED" && (!service.validUntil || Date.parse(service.validUntil) > Date.now())));
    const balance = canShowBalance ? serviceQuoteBalance.safeParse(quote).data : undefined;
    return [claimQuoteEntry.parse({ ...service, ...(balance && { balance }) })];
  });
  if (new Set(published.map(({ id }) => id)).size !== published.length) throw new Error("Duplicate claim quote");
  return published;
}

export function canReviewClaimQuote({ claimType, status }: { claimType: string; status: string }) {
  return claimType === "MAINTENANCE" && status === "RESOLUTION_IN_PROGRESS";
}

export function readCurrentServiceQuote(payload: unknown, claim: ClaimProof) {
  const history = quoteListResponse.safeParse(payload).data?.data.quotes;
  if (!history || history.some((entry) => (entry.claimId !== undefined && entry.claimId !== claim.claimId) ||
      (entry.orderId !== undefined && entry.orderId !== claim.orderId))) return null;
  // Commerce selects the latest non-draft service quote under the claim payment lock.
  const available = history.filter(({ status }) => status !== "DRAFT");
  const parsed = z.array(quoteHistoryEntry).min(1).safeParse(available).data;
  if (!parsed || new Set(parsed.map(({ id }) => id)).size !== parsed.length) return null;
  const sorted = parsed.toSorted((left, right) => left.versionNo - right.versionNo);
  if (sorted.some((entry, index) => entry.versionNo !== index + 1)) return null;
  const current = sorted[sorted.length - 1];
  const prior = sorted.slice(0, -1);
  if (prior.some(({ status }) => status === "ISSUED" || status === "ACCEPTED")) return null;
  const candidate = available.find(({ id }) => id === current.id);
  return candidate ? { candidate, current, prior, hasDraft: available.length !== history.length } : null;
}

export function reviewedServiceBalance(quote: {
  totalAmount: number; currency: string; balance?: z.output<typeof serviceQuoteBalance>;
}) {
  const { balance, totalAmount, currency } = quote;
  if (currency !== "VND" || !Number.isSafeInteger(totalAmount) || !balance || balance.pendingRefundAmount !== 0 ||
      balance.paidAmount !== balance.carriedOverAmount || balance.carriedOverAmount > totalAmount ||
      balance.amountDue !== totalAmount - balance.carriedOverAmount) return undefined;
  return balance;
}

export function canPayServiceQuote(quote: z.output<typeof claimQuoteEntry>, history: z.output<typeof claimQuoteEntry>[]) {
  const reviewed = reviewedServiceBalance(quote);
  return quote.status === "ACCEPTED" && Boolean(quote.acceptedAt) && !!reviewed && reviewed.amountDue > 0 &&
    (reviewed.carriedOverAmount === 0 || history.some(({ versionNo, acceptedAt }) => versionNo < quote.versionNo && acceptedAt));
}

export function canReadSettledServicePayment(quote: z.output<typeof claimQuoteEntry>, history: z.output<typeof claimQuoteEntry>[]) {
  const balance = quote.balance;
  return quote.status === "ACCEPTED" && Boolean(quote.acceptedAt) && quote.currency === "VND" &&
    balance?.amountDue === 0 && balance.paidAmount > 0 && balance.pendingRefundAmount === 0 &&
    !history.some((entry) => entry.id !== quote.id && entry.versionNo >= quote.versionNo);
}

export function canDeclineServiceQuote(
  quote: z.output<typeof claimQuoteEntry>, history: Pick<z.output<typeof publicQuote>, "id" | "versionNo" | "status" | "acceptedAt">[],
  now = Date.now(),
) {
  const versions = history.toSorted((left, right) => left.versionNo - right.versionNo);
  if (quote.status !== "ISSUED" || quote.acceptedAt || quote.currency !== "VND" ||
      !Number.isSafeInteger(quote.totalAmount) || quote.totalAmount <= 0 ||
      (quote.validUntil && Date.parse(quote.validUntil) <= now) ||
      versions.length !== quote.versionNo || versions.at(-1)?.id !== quote.id ||
      versions.some(({ versionNo, status, acceptedAt }, index) =>
        versionNo !== index + 1 || (index < versions.length - 1 && (status === "ACCEPTED" || status === "ISSUED")) ||
        (index === versions.length - 1 && (status !== "ISSUED" || Boolean(acceptedAt))))) return false;
  if (quote.versionNo === 1 && !quote.balance) return true;
  return !!quote.balance && quote.balance.amountDue <= quote.totalAmount;
}

export function readClaimQuoteReview(payload: unknown, claim: ClaimProof, now: number, allowAccepted = false) {
  const latest = readCurrentServiceQuote(payload, claim);
  if (!latest) return null;
  const { candidate } = latest;
  const selected = serviceQuoteWithLines.safeParse(candidate);
  if (!selected.success) return null;
  const { items, subtotalAmount, deliveryAmount, adjustmentAmount, ...quote } = selected.data;
  const hasBalance = Object.keys(serviceQuoteBalance.shape).some((field) => candidate[field] !== undefined);
  const balance = reviewedServiceBalance({ ...quote, balance: serviceQuoteBalance.safeParse(candidate).data });
  if (quote.totalAmount <= 0 || ((hasBalance || quote.versionNo > 1) && !balance) ||
      (balance && balance.carriedOverAmount > 0 && !latest.prior.some(({ acceptedAt }) => acceptedAt)) ||
      (quote.status === "ISSUED" ? quote.acceptedAt || (quote.validUntil && Date.parse(quote.validUntil) <= now) :
        !allowAccepted || !quote.acceptedAt)) return null;
  if (items.some((line) => line.ringItemId && line.ringItemId !== claim.ringItemId) ||
      new Set(items.map((line) => line.id)).size !== items.length ||
      items.reduce((sum, line) => sum + BigInt(line.lineAmount), BigInt(0)) !== BigInt(subtotalAmount) ||
      BigInt(subtotalAmount) + BigInt(deliveryAmount) + BigInt(adjustmentAmount) !== BigInt(quote.totalAmount)) return null;

  const terms = quoteReviewTerms.parse({
    quoteId: quote.id, ringItemId: claim.ringItemId, subtotalAmount, deliveryAmount, adjustmentAmount, items,
    ...(balance && { balance }),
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
