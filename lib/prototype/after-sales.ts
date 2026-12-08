import type { PrototypeOrderRecord } from "./orders";
import { applyReceivingEvent, vietnamOrderDay, type OrderReceiving, type OrderReceivingEvent, type PlainFulfillment } from "./plain-order.ts";
import { handoverAnniversary, matchesRingIds } from "./order-benefits.ts";
import { totalPersonalizedPaid } from "./personalized-order.ts";

const dayMs = 86_400_000;
export const claimCategories = {
  DEFECT: "Possible manufacturing defect", MISMATCH: "Wrong item or configuration", CARE: "Cleaning or polishing",
  RESIZE: "Resize request", DAMAGE: "Wear or accidental damage", OTHER: "Other issue",
} as const;
export const claimResolutions = { WARRANTY: "Warranty", MAINTENANCE: "Maintenance", RETURN: "Return" } as const;
type Resolution = keyof typeof claimResolutions;
export type AfterSalesDecision = Resolution | "REJECTED";
export type MaintenanceScope = "STANDARD_POLISHING" | "OTHER";

export const claimImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxClaimImageBytes = 5 * 1024 * 1024;
export type ClaimEvidence = { id: string; name: string; type: string; size: number };
export type ClaimIssue = {
  category: keyof typeof claimCategories;
  description: string;
  discoveredDate?: string;
  requestedResolution?: Resolution;
  evidence: ClaimEvidence[];
};
type EvidenceRequest = { id: string; message: string; at: string; reply?: { note: string; at: string; evidence: ClaimEvidence[] } };
type Reference = { reference: string; at: string };
type Attempt = Reference & { amount: number; outcome: "succeeded" | "failed" | "pending"; pendingAt?: string };
type ServiceQuote = Reference & { id: string; version: number; scope: string; amount: number; reply?: { accepted: boolean; at: string } };
type WarrantyOffer = { id: string; at: string; note: string; reply?: { accepted: boolean; at: string } };
type WarrantyRecovery = { failure: Reference & { reason: string }; offers: WarrantyOffer[]; approval?: Reference & { offerId: string }; receipt?: Reference };

export type AfterSalesClaim = {
  id: string;
  ringId: string;
  proofReference: string;
  submittedAt: string;
  previousClaimId?: string;
  issue: ClaimIssue;
  warrantyInWindow: boolean;
  directReturnInWindow: boolean;
  evidenceRequests: EvidenceRequest[];
  decision?: { outcome: AfterSalesDecision; reason: string; at: string; serviceScope?: MaintenanceScope };
  intake?: Reference;
  quotes: ServiceQuote[];
  payments: (Attempt & { quoteId: string })[];
  work?: Reference & { polishingPeriod?: string };
  qc?: Reference;
  warrantyRecovery?: WarrantyRecovery;
  fulfillment?: PlainFulfillment;
  receiving?: OrderReceiving;
  returnDisposition?: Reference;
  refunds: Attempt[];
  closure?: Reference;
};
export type OrderAfterSales = { claims: AfterSalesClaim[]; planActivations?: Record<string, Reference> };
export type ClaimAction =
  | { type: "request-evidence"; requestId: string; message: string }
  | { type: "reply-evidence"; requestId: string; note: string; evidence: ClaimEvidence[] }
  | { type: "resolve-claim"; outcome: AfterSalesDecision; reason: string; serviceScope?: MaintenanceScope }
  | { type: "record-intake"; ringId: string; reference: string }
  | { type: "issue-service-quote"; quoteId: string; amount: number; scope: string }
  | { type: "answer-service-quote"; quoteId: string; accepted: boolean }
  | { type: "pay-service"; quoteId: string; amount: number; reference: string; outcome: "succeeded" | "failed" }
  | { type: "start-service"; reference: string }
  | { type: "pass-service-qc"; workReference: string; reference: string }
  | { type: "record-warranty-failure"; workReference?: string; reference: string; reason: string }
  | { type: "offer-warranty-return"; offerId: string; note: string }
  | { type: "answer-warranty-return"; offerId: string; accepted: boolean }
  | { type: "approve-warranty-return"; offerId: string; reference: string }
  | { type: "record-warranty-return-receipt"; ringId: string; reference: string }
  | { type: "choose-handback"; fulfillment: PlainFulfillment }
  | { type: "claim-receiving"; event: OrderReceivingEvent }
  | { type: "record-return-disposition"; reference: string }
  | { type: "record-claim-refund"; amount: number; reference: string; outcome: Attempt["outcome"] }
  | { type: "close-claim"; reference: string };
export type AfterSalesEvent =
  | { type: "submit-claim"; id: string; ringId: string; proofReference: string; issue: ClaimIssue; previousClaimId?: string }
  | { type: "activate-polishing"; ringId: string; reference: string }
  | ({ claimId: string } & ClaimAction);

export function completedSaleProof(record: PrototypeOrderRecord) {
  const { plain, personalized, items } = record;
  const proof = plain?.handover ?? personalized?.handover;
  if (record.source !== "customer" || !proof?.reference.trim() || !proof.appointmentId ||
    !Number.isFinite(Date.parse(proof.at)) || !items.length || new Set(items.map(({ id }) => id)).size !== items.length ||
    !matchesRingIds(items, proof.ringItemIds)) return;
  if (plain?.quote && plain.payment?.quoteId === plain.quote.id && plain.confirmation?.quoteId === plain.quote.id &&
    plain.payment.amount === plain.quote.total) return proof;
  if (personalized?.quote && personalized.invoice?.quoteVersion === personalized.quote.version && personalized.invoice.total === personalized.quote.total &&
    personalized.productionLock?.quoteVersion === personalized.quote.version && totalPersonalizedPaid(personalized) >= personalized.quote.total) return proof;
}

function note(value: string, max: number) {
  const text = value.trim();
  return text && text.length <= max ? text : undefined;
}

function validEvidence(files: ClaimEvidence[], existing: AfterSalesClaim[]) {
  const used = existing.flatMap((claim) => [...claim.issue.evidence,
    ...claim.evidenceRequests.flatMap((entry) => entry.reply?.evidence ?? [])]);
  return files.length <= 3 && new Set(files.map(({ id }) => id)).size === files.length && files.every((file) =>
    note(file.id, 160) && note(file.name, 180) && claimImageTypes.includes(file.type) &&
    Number.isSafeInteger(file.size) && file.size > 0 && file.size <= maxClaimImageBytes && !used.some(({ id }) => id === file.id));
}

export function claimServiceCredit(claim: AfterSalesClaim) {
  return claim.payments.reduce((sum, entry) => sum + (entry.outcome === "succeeded" ? entry.amount : 0), 0);
}

export function claimServiceDue(claim: AfterSalesClaim) {
  const quote = claim.quotes.at(-1);
  return quote?.reply?.accepted ? Math.max(0, quote.amount - claimServiceCredit(claim)) : undefined;
}

function purchasedPolishing(record: PrototypeOrderRecord, ringId: string) {
  return (record.plain?.quote ?? record.personalized?.quote)?.benefits?.[ringId]?.maintenancePlan === "LIFETIME_POLISHING";
}

export function claimPolishingCoverage(record: PrototypeOrderRecord, claim: AfterSalesClaim, at: string) {
  if (claim.decision?.serviceScope !== "STANDARD_POLISHING" || !purchasedPolishing(record, claim.ringId)) return {};
  const proof = completedSaleProof(record);
  const activation = record.afterSales?.planActivations?.[claim.ringId];
  const now = Date.parse(at);
  if (!proof || !activation || now < Date.parse(activation.at)) return { pending: true };
  const years = Number(vietnamOrderDay(at).slice(0, 4)) - Number(vietnamOrderDay(proof.at).slice(0, 4));
  const year = Math.max(0, years - (now < Date.parse(handoverAnniversary(proof.at, years)) ? 1 : 0));
  const start = handoverAnniversary(proof.at, year);
  const used = record.afterSales?.claims.filter((entry) =>
    entry.ringId === claim.ringId && entry.closure && entry.work?.polishingPeriod === start).length ?? 0;
  return { period: used < 2 ? start : undefined };
}

export function claimIsReturn(claim: AfterSalesClaim) {
  return claim.decision?.outcome === "RETURN" || !!claim.warrantyRecovery?.approval;
}

export function claimReturnReceivedAt(claim: AfterSalesClaim) {
  if (claim.warrantyRecovery?.approval) return claim.warrantyRecovery.receipt?.at;
  if (claim.decision?.outcome === "RETURN") return claim.intake?.at;
}

export function claimRefundAmount(record: PrototypeOrderRecord, claim: AfterSalesClaim) {
  if (!claimIsReturn(claim)) {
    return claim.quotes.at(-1)?.reply?.accepted === false ? claimServiceCredit(claim) || undefined : undefined;
  }
  const quote = record.plain?.quote ?? record.personalized?.quote;
  if (!quote || record.plain?.payment?.method === "CASH") return;
  if (record.items.length === 1) return quote.total;
  const lines = record.provisionalQuote?.ringTotals;
  const total = record.items.reduce((sum, { id }) => sum + (lines?.[id] ?? 0), 0);
  if (!lines || quote.total !== total || quote.approvedChangeId || !lines[claim.ringId] ||
    (record.plain?.pastQuotes?.length ?? record.personalized?.previousQuotes.length ?? 0) > 0) return;
  return lines[claim.ringId];
}

export function unworkedClaim(claim: AfterSalesClaim) {
  return claim.decision?.outcome === "REJECTED" || claim.quotes.at(-1)?.reply?.accepted === false;
}

export function claimHandbackReadyAt(claim: AfterSalesClaim) {
  if (claim.qc) return claim.qc.at;
  if (claim.intake && unworkedClaim(claim)) {
    const credit = claimServiceCredit(claim);
    const refund = claim.refunds.at(-1);
    if (credit === 0) return claim.quotes.at(-1)?.reply?.at ?? claim.intake.at;
    if (refund?.outcome === "succeeded" && refund.amount === credit) return refund.at;
  }
}

export function isReturnedRing(record: PrototypeOrderRecord, ringId: string) {
  return !!record.afterSales?.claims.some((claim) => claim.ringId === ringId && claimIsReturn(claim) &&
    claim.refunds.some(({ outcome }) => outcome === "succeeded"));
}

export function canOpenRingClaim(record: PrototypeOrderRecord, ringId: string) {
  return record.items.some(({ id }) => id === ringId) && !isReturnedRing(record, ringId) &&
    !record.afterSales?.claims.some((claim) => claim.ringId === ringId && !claim.closure);
}

export function claimStatus(claim: AfterSalesClaim) {
  const quote = claim.quotes.at(-1);
  if (claim.closure) return "Closed";
  if (!claim.decision) return claim.evidenceRequests.length
    ? claim.evidenceRequests.at(-1)?.reply ? "Under review" : "More information needed" : "Submitted";
  if (claimHandbackReadyAt(claim)) return claim.receiving?.appointment ? "Handback scheduled" : "Ready for handback";
  if (unworkedClaim(claim)) return claim.decision.outcome === "REJECTED" ? "Claim declined" : "Quote declined";
  if (claimIsReturn(claim)) return !claimReturnReceivedAt(claim) ? "Return approved"
    : claim.refunds.some(({ outcome }) => outcome === "succeeded") ? "Refund recorded" : "Return in progress";
  if (claim.warrantyRecovery) {
    const offer = claim.warrantyRecovery.offers.at(-1);
    return offer && !offer.reply ? "Warranty return offer ready" : "Warranty recovery under review";
  }
  if (claim.work) return "Service in progress";
  if (!claim.intake) return "Awaiting store intake";
  if (!quote) return "Service preparation";
  if (!quote.reply) return "Service quote ready";
  return claimServiceDue(claim) ? "Service payment due" : "Service preparation";
}

function uniqueReference(record: PrototypeOrderRecord, reference: string) {
  return note(reference, 160) === reference && record.plain?.payment?.reference !== reference &&
    !record.personalized?.payments.some(({ id }) => id === reference) &&
    !record.personalized?.finalPaymentAttempts?.some(({ id }) => id === reference) &&
    !record.afterSales?.claims.some((claim) =>
      [...claim.payments, ...claim.refunds].some((entry) => entry.reference === reference));
}

function applyClaimAction(record: PrototypeOrderRecord, claim: AfterSalesClaim, action: ClaimAction, at: string): AfterSalesClaim {
  const now = Date.parse(at);
  const evidenceRequest = claim.evidenceRequests.at(-1);
  const quote = claim.quotes.at(-1);
  const credit = claimServiceCredit(claim);
  const outcome = claim.decision?.outcome;
  const recovery = claim.warrantyRecovery;
  const offer = recovery?.offers.at(-1);
  const withEvidence = (entry: EvidenceRequest) => [...claim.evidenceRequests.slice(0, -1), entry];
  if (claim.closure || now < Date.parse(claim.submittedAt)) return claim;

  switch (action.type) {
    case "request-evidence": {
      const message = note(action.message, 1000);
      if (claim.decision || (evidenceRequest && (!evidenceRequest.reply || now < Date.parse(evidenceRequest.reply.at))) ||
        !message || !note(action.requestId, 160) || claim.evidenceRequests.some(({ id }) => id === action.requestId)) return claim;
      return { ...claim, evidenceRequests: [...claim.evidenceRequests, { id: action.requestId, message, at }] };
    }
    case "reply-evidence": {
      const reply = note(action.note, 1500);
      if (!evidenceRequest || evidenceRequest.reply || evidenceRequest.id !== action.requestId ||
        now < Date.parse(evidenceRequest.at) || !reply || !validEvidence(action.evidence, record.afterSales?.claims ?? [])) return claim;
      return { ...claim, evidenceRequests: withEvidence({ ...evidenceRequest, reply: { note: reply, at, evidence: action.evidence } }) };
    }
    case "resolve-claim": {
      const reason = note(action.reason, 1000);
      const coveredCategory = claim.issue.category === "DEFECT" || claim.issue.category === "MISMATCH";
      if (claim.decision || !reason || (evidenceRequest && (!evidenceRequest.reply || now < Date.parse(evidenceRequest.reply.at))) ||
        (action.outcome !== "REJECTED" && !Object.hasOwn(claimResolutions, action.outcome)) ||
        (action.outcome === "MAINTENANCE" && action.serviceScope !== "STANDARD_POLISHING" && action.serviceScope !== "OTHER") ||
        (action.outcome === "WARRANTY" && (!claim.warrantyInWindow || !coveredCategory)) ||
        (action.outcome === "RETURN" && (!claim.directReturnInWindow || !coveredCategory))) return claim;
      return { ...claim, decision: { outcome: action.outcome, reason, at,
        ...(action.outcome === "MAINTENANCE" && { serviceScope: action.serviceScope }) } };
    }
    case "record-intake":
      if (!outcome || outcome === "REJECTED" || claim.intake || action.ringId !== claim.ringId ||
        !note(action.reference, 160) || now < Date.parse(claim.decision!.at)) return claim;
      return { ...claim, intake: { reference: action.reference, at } };
    case "issue-service-quote": {
      const scope = note(action.scope, 1000);
      const plan = claimPolishingCoverage(record, claim, at);
      if (outcome !== "MAINTENANCE" || !claim.intake || claim.work || quote?.reply?.accepted === false ||
        !scope || !note(action.quoteId, 160) || claim.quotes.some(({ id }) => id === action.quoteId) ||
        !Number.isSafeInteger(action.amount) || action.amount <= 0 || action.amount < credit || plan.pending || plan.period ||
        now < Math.max(Date.parse(claim.intake.at), ...claim.payments.map((entry) => Date.parse(entry.at)),
          ...(quote ? [Date.parse(quote.reply?.at ?? quote.at)] : []))) return claim;
      return { ...claim, quotes: [...claim.quotes, {
        id: action.quoteId, version: (quote?.version ?? 0) + 1, amount: action.amount, scope, at, reference: action.quoteId,
      }] };
    }
    case "answer-service-quote":
      if (!quote || quote.id !== action.quoteId || quote.reply || claim.work || now < Date.parse(quote.at) ||
        typeof action.accepted !== "boolean") return claim;
      return { ...claim, quotes: [...claim.quotes.slice(0, -1), { ...quote, reply: { accepted: action.accepted, at } }] };
    case "pay-service": {
      const due = claimServiceDue(claim);
      if (!quote?.reply?.accepted || quote.id !== action.quoteId || claim.work || !due || due !== action.amount ||
        now < Date.parse(quote.reply.at) || !uniqueReference(record, action.reference) ||
        (action.outcome !== "succeeded" && action.outcome !== "failed")) return claim;
      return { ...claim, payments: [...claim.payments, {
        quoteId: quote.id, amount: due, outcome: action.outcome, reference: action.reference, at,
      }] };
    }
    case "start-service": {
      const plan = claimPolishingCoverage(record, claim, at);
      const authorized = outcome === "WARRANTY" || (outcome === "MAINTENANCE" &&
        (quote ? quote.reply?.accepted && credit === quote.amount : !!plan.period));
      if (!authorized || !claim.intake || claim.work || recovery || !note(action.reference, 160) ||
        now < Math.max(Date.parse(claim.intake.at), ...claim.payments.map((entry) => Date.parse(entry.at)),
          ...(quote?.reply ? [Date.parse(quote.reply.at)] : []))) return claim;
      return { ...claim, work: { reference: action.reference, at, ...(outcome === "MAINTENANCE" && !quote && { polishingPeriod: plan.period }) } };
    }
    case "pass-service-qc":
      if (!claim.work || claim.qc || recovery || claim.work.reference !== action.workReference || !note(action.reference, 160) ||
        now < Date.parse(claim.work.at)) return claim;
      return { ...claim, qc: { reference: action.reference, at } };
    case "record-warranty-failure": {
      const reason = note(action.reason, 1000);
      if (outcome !== "WARRANTY" || !claim.intake || claim.qc || recovery || !reason ||
        action.workReference !== claim.work?.reference || !note(action.reference, 160) ||
        now < Date.parse(claim.work?.at ?? claim.intake.at)) return claim;
      return { ...claim, warrantyRecovery: { failure: { reference: action.reference, at, reason }, offers: [] } };
    }
    case "offer-warranty-return": {
      const proposal = note(action.note, 1000);
      if (!recovery || (offer && offer.reply?.accepted !== false) || !proposal || !note(action.offerId, 160) ||
        recovery.offers.some(({ id }) => id === action.offerId) || now < Date.parse(offer?.reply?.at ?? recovery.failure.at)) return claim;
      return { ...claim, warrantyRecovery: { ...recovery, offers: [...recovery.offers, { id: action.offerId, at, note: proposal }] } };
    }
    case "answer-warranty-return":
      if (!recovery || !offer || offer.id !== action.offerId || offer.reply || now < Date.parse(offer.at) ||
        typeof action.accepted !== "boolean") return claim;
      return { ...claim, warrantyRecovery: { ...recovery, offers: [...recovery.offers.slice(0, -1), { ...offer, reply: { accepted: action.accepted, at } }] } };
    case "approve-warranty-return":
      if (!recovery || !offer?.reply?.accepted || action.offerId !== offer.id || recovery.approval ||
        !note(action.reference, 160) || now < Date.parse(offer.reply.at)) return claim;
      return { ...claim, warrantyRecovery: { ...recovery, approval: { reference: action.reference, offerId: offer.id, at } } };
    case "record-warranty-return-receipt":
      if (!recovery?.approval || recovery.receipt || action.ringId !== claim.ringId || action.reference === claim.intake?.reference ||
        !note(action.reference, 160) || now < Date.parse(recovery.approval.at)) return claim;
      return { ...claim, warrantyRecovery: { ...recovery, receipt: { reference: action.reference, at } } };
    case "choose-handback": {
      const ready = claimHandbackReadyAt(claim);
      if (!ready || now < Date.parse(ready) || claim.receiving?.appointment) return claim;
      if (action.fulfillment.method === "PICKUP") return { ...claim, fulfillment: { method: "PICKUP" } };
      const address = action.fulfillment.method === "DELIVERY" ? note(action.fulfillment.address, 300) : undefined;
      return address ? { ...claim, fulfillment: { method: "DELIVERY", address } } : claim;
    }
    case "claim-receiving": {
      const readyAt = claimHandbackReadyAt(claim);
      if (!readyAt || !claim.fulfillment || now < Date.parse(readyAt)) return claim;
      const event = action.event;
      const sale = record.plain ?? record.personalized;
      const original = [sale?.appointment, ...sale?.pastAppointments ?? []];
      const otherClaims = record.afterSales?.claims.filter((entry) => entry.id !== claim.id) ?? [];
      const previousAppointments = [...original, ...otherClaims.flatMap((entry) => [
        entry.receiving?.appointment, ...entry.receiving?.pastAppointments ?? [],
      ])];
      if ((event.type === "book-date" && event.id === sale?.handover?.appointmentId) ||
        ("credential" in event && event.type !== "record-handover" && previousAppointments.some((entry) => entry &&
        ((event.type === "book-date" && entry.id === event.id) || entry.credential === event.credential ||
          entry.previousCredentials?.includes(event.credential)))) ||
        (event.type === "record-handover" && (!matchesRingIds([{ id: claim.ringId }], event.ringItemIds) ||
          event.reference === claim.proofReference || otherClaims.some((entry) => entry.receiving?.handover?.reference === event.reference)))) return claim;
      const previous = claim.receiving ?? {};
      const receiving = applyReceivingEvent(previous, { fulfillment: claim.fulfillment, readyAt, settledAt: readyAt,
        paymentReferences: claim.payments.map(({ reference }) => reference) }, event, at);
      return receiving === previous ? claim : { ...claim, receiving,
        ...(receiving.handover && { closure: { reference: receiving.handover.reference, at } }) };
    }
    case "record-return-disposition": {
      const received = claimReturnReceivedAt(claim);
      if (!received || claim.returnDisposition || !note(action.reference, 160) || now < Date.parse(received)) return claim;
      return { ...claim, returnDisposition: { reference: action.reference, at } };
    }
    case "record-claim-refund": {
      const amount = claimRefundAmount(record, claim);
      const refundReadyAt = claimIsReturn(claim) ? claim.returnDisposition?.at : quote?.reply?.at;
      const last = claim.refunds.at(-1);
      if (!refundReadyAt || !amount || amount !== action.amount ||
        claim.refunds.some(({ outcome }) => outcome === "succeeded") || now < Date.parse(refundReadyAt) ||
        now < Date.parse(last?.at ?? "") || !["pending", "failed", "succeeded"].includes(action.outcome)) return claim;
      if (last?.outcome === "pending") {
        if (action.reference !== last.reference || action.outcome === "pending" || amount !== last.amount) return claim;
        return { ...claim, refunds: [...claim.refunds.slice(0, -1), { ...last, outcome: action.outcome, at, pendingAt: last.at }] };
      }
      if (!uniqueReference(record, action.reference)) return claim;
      return { ...claim, refunds: [...claim.refunds, { reference: action.reference, amount, outcome: action.outcome, at }] };
    }
    case "close-claim": {
      if (!note(action.reference, 160)) return claim;
      const refund = claim.refunds.at(-1);
      if ((claimIsReturn(claim) && refund?.outcome === "succeeded" && now >= Date.parse(refund.at)) ||
        (outcome && unworkedClaim(claim) && !claim.intake && credit === 0 &&
          now >= Date.parse(quote?.reply?.at ?? claim.decision!.at))) return { ...claim, closure: { reference: action.reference, at } };
      return claim;
    }
  }
}

export function applyAfterSalesEvent(record: PrototypeOrderRecord, event: AfterSalesEvent, at: string): PrototypeOrderRecord {
  const proof = completedSaleProof(record);
  const now = Date.parse(at);
  if (!proof || !Number.isFinite(now) || now < Date.parse(proof.at)) return record;
  const afterSales = record.afterSales ?? { claims: [] };
  const { claims } = afterSales;
  if (event.type === "activate-polishing") {
    if (!record.items.some(({ id }) => id === event.ringId) || isReturnedRing(record, event.ringId) || !purchasedPolishing(record, event.ringId) ||
      afterSales.planActivations?.[event.ringId] || !note(event.reference, 160)) return record;
    return { ...record, afterSales: { ...afterSales, planActivations: { ...afterSales.planActivations, [event.ringId]: { reference: event.reference, at } } } };
  }
  if (event.type === "submit-claim") {
    const description = note(event.issue.description, 1500);
    const discovered = event.issue.discoveredDate;
    const discoveredAt = discovered ? Date.parse(`${discovered}T00:00:00+07:00`) : undefined;
    if (event.proofReference !== proof.reference || !canOpenRingClaim(record, event.ringId) ||
      !description || !Object.hasOwn(claimCategories, event.issue.category) || !note(event.id, 160) ||
      (event.issue.requestedResolution && !Object.hasOwn(claimResolutions, event.issue.requestedResolution)) ||
      (discoveredAt !== undefined && (!Number.isFinite(discoveredAt) || vietnamOrderDay(new Date(discoveredAt).toISOString()) !== discovered ||
        discovered! > vietnamOrderDay(at))) ||
      claims.some((claim) => claim.id === event.id) ||
      (event.previousClaimId && !claims.some((claim) => claim.id === event.previousClaimId && claim.ringId === event.ringId && claim.closure)) ||
      !validEvidence(event.issue.evidence, claims)) return record;
    return { ...record, afterSales: { ...afterSales, claims: [...claims, {
      id: event.id, ringId: event.ringId, proofReference: proof.reference, submittedAt: at, previousClaimId: event.previousClaimId,
      issue: { ...event.issue, description }, warrantyInWindow: now < Date.parse(handoverAnniversary(proof.at)),
      directReturnInWindow: now - Date.parse(proof.at) <= 7 * dayMs, evidenceRequests: [], quotes: [], payments: [], refunds: [],
    }] } };
  }
  const claim = claims.find(({ id }) => id === event.claimId);
  if (!claim || claim.proofReference !== proof.reference) return record;
  const next = applyClaimAction(record, claim, event, at);
  return next === claim ? record : { ...record, afterSales: { ...afterSales, claims: claims.map((entry) => entry === claim ? next : entry) } };
}
