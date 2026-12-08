import type { PrototypeOrderItem, PrototypeOrderSource, PrototypeOrderStatus } from "./orders";
import type { OrderReceiving, PlainFulfillment } from "./plain-order";
import type { RingBenefitSelections } from "./order-benefits";
import type { CertifiedSelection } from "./certified-gemstones";
import { approvedOrderChangeId, lastOrderChangeReviewAt, pendingOrderChange, type OrderChangeReview } from "./pre-lock-change.ts";

type Transform = PrototypeOrderItem["transform"];
export const FINGERPRINT_TRANSFORM_RANGES = {
  orbit: { min: -1, max: 1, step: 0.01 },
  scale: { min: 0.6, max: 1.5, step: 0.01 },
  rotate: { min: -180, max: 180, step: 1 },
};
type VersionBindings = Record<string, number>;
type DesignReview = { decision: "approved" | "changes-requested"; at: string; reason?: string };

type RingVersion = {
  version: number;
  size?: string;
  state: "draft" | "submitted" | "approved" | "review-not-required" | "superseded";
  transform: Transform;
  soundWaveStartMs?: number;
  submittedAt?: string;
  review?: DesignReview;
};

type RingReview = {
  id: string;
  package: "fingerprint" | "soundwave" | "none";
  current: RingVersion;
  previous: RingVersion[];
};

type FinalQuote = { version: number; total: number; ringVersions: VersionBindings; fulfillment: PlainFulfillment; issuedAt: string;
  benefits?: RingBenefitSelections; approvedChangeId?: string; certifiedStones?: CertifiedSelection[] };
type Confirmation = { quoteVersion: number; confirmedAt: string; ringVersions: VersionBindings };
type P2Attempt = { id: string; quoteVersion: number; amount: number; outcome: "succeeded" | "failed"; at: string };
type P3Attempt = P2Attempt & { method: "PAYOS" };
type FinalInspection = { ringId: string; version: number; result: "pass" | "fail"; reference: string; at: string };

export type PersonalizedOrder = OrderReceiving & {
  estimate: number;
  fulfillment?: PlainFulfillment;
  rings: RingReview[];
  p1Paid: number;
  payments: P2Attempt[];
  lastQuoteVersion: number;
  changeReview?: OrderChangeReview;
  quote?: FinalQuote;
  confirmation?: Confirmation;
  previousQuotes: { quote: FinalQuote; confirmation?: Confirmation }[];
  productionLock?: { quoteVersion: number; ringVersions: VersionBindings; at: string; certifiedStones?: CertifiedSelection[] };
  productionStartedAt?: string;
  qualityChecks?: FinalInspection[];
  readyAt?: string;
  finalPaymentAttempts?: P3Attempt[];
  invoice?: { quoteVersion: number; total: number; issuedAt: string };
};

export type PersonalizedOrderEvent =
  | { type: "set-fulfillment"; fulfillment: PlainFulfillment }
  | { type: "submit-design"; ringId: string; version: number; transform: Transform; soundWaveStartMs?: number; soundWaveDurationMs?: number }
  | { type: "review-design"; ringId: string; version: number; decision: DesignReview["decision"]; reason?: string }
  | { type: "issue-quote"; total: number; previousVersion: number; ringVersions: VersionBindings; benefits?: RingBenefitSelections;
    approvedChangeId?: string; certifiedStones?: CertifiedSelection[] }
  | { type: "confirm-quote"; quoteVersion: number }
  | { type: "record-p2"; id: string; quoteVersion: number; amount: number; outcome: P2Attempt["outcome"] }
  | { type: "authorize-production"; quoteVersion: number }
  | { type: "start-production"; quoteVersion: number }
  | ({ type: "record-final-qc" } & Omit<FinalInspection, "at">)
  | ({ type: "record-p3" } & Omit<P3Attempt, "at">);

export function createPersonalizedOrder(
  items: Pick<PrototypeOrderItem, "id" | "size" | "personalization" | "transform" | "personalizationConfirmed">[],
  sources: PrototypeOrderSource[], estimate: number, p1Paid: number, fulfillment?: PlainFulfillment,
): PersonalizedOrder {
  const rings = items.map((item): RingReview => {
    const kind = item.personalization === "SoundWave" ? "soundwave" : item.personalization === "No personalization" ? "none" : "fingerprint";
    const soundWaveStartMs = sources.find((source) => source.type === "soundwave" && source.ringItemIds.includes(item.id))
      ?.soundWave?.startMsByRing[item.id];
    return {
      id: item.id, package: kind, previous: [],
      current: {
        version: 1, size: item.size, state: kind === "none" ? "review-not-required" : item.personalizationConfirmed ? "submitted" : "draft",
        transform: { ...item.transform }, soundWaveStartMs,
      },
    };
  });
  return { rings, estimate, fulfillment, p1Paid, payments: [], previousQuotes: [], lastQuoteVersion: 0 };
}

export function currentRingVersions(order: PersonalizedOrder): VersionBindings {
  return Object.fromEntries(order.rings.map(({ id, current }) => [id, current.version]));
}

function versionsMatch(order: PersonalizedOrder, bindings: VersionBindings) {
  return Object.keys(bindings).length === order.rings.length && order.rings.every(({ id, current }) => bindings[id] === current.version);
}

export function readyForFinalQuote(order: PersonalizedOrder) {
  return order.rings.length > 0 && order.rings.every(({ current }) => current.state === "approved" || current.state === "review-not-required");
}

export function personalizedPaidCredit(order: PersonalizedOrder) {
  return order.payments.reduce((credit, entry) => entry.outcome === "succeeded" ? credit + entry.amount : credit, order.p1Paid);
}

export function secondPaymentDue(order: PersonalizedOrder) {
  if (!order.quote) return undefined;
  const { total } = order.quote;
  const minimum = Math.floor(total / 10) * 7 + Math.ceil((total % 10) * 7 / 10);
  return Math.max(0, minimum - personalizedPaidCredit(order));
}

export function totalPersonalizedPaid(order: PersonalizedOrder) {
  return (order.finalPaymentAttempts ?? []).reduce(
    (paid, attempt) => attempt.outcome === "succeeded" ? paid + attempt.amount : paid, personalizedPaidCredit(order),
  );
}

export function finalPaymentDue(order: PersonalizedOrder) {
  if (!order.readyAt || !order.quote) return undefined;
  return Math.max(0, order.quote.total - totalPersonalizedPaid(order));
}

function activeProductionQuote(order: PersonalizedOrder) {
  const { quote, confirmation, productionLock } = order;
  if (quote && confirmation?.quoteVersion === quote.version && productionLock?.quoteVersion === quote.version &&
    versionsMatch(order, quote.ringVersions) && versionsMatch(order, confirmation.ringVersions) &&
    versionsMatch(order, productionLock.ringVersions)) return quote;
}

export function applyPersonalizedOrderEvent(order: PersonalizedOrder, event: PersonalizedOrderEvent, at: string): PersonalizedOrder {
  const now = Date.parse(at);
  if (!Number.isFinite(now) || order.p1Paid <= 0 || pendingOrderChange(order)) return order;
  if (event.type === "start-production") {
    return order.productionLock?.quoteVersion === event.quoteVersion && !order.productionStartedAt && now >= Date.parse(order.productionLock.at)
      ? { ...order, productionStartedAt: at } : order;
  }
  if (event.type === "record-final-qc") {
    const quote = activeProductionQuote(order);
    const prior = order.qualityChecks ?? [];
    const reference = event.reference.trim();
    if (!quote || !order.productionStartedAt || order.readyAt || now < Date.parse(order.productionStartedAt) ||
      quote.ringVersions[event.ringId] !== event.version || !reference ||
      prior.some((check) => check.reference === reference) || (prior.length && now < Date.parse(prior[prior.length - 1].at))) return order;
    const qualityChecks = [...prior, { ringId: event.ringId, version: event.version, result: event.result, reference, at }];
    const allPassed = order.rings.every(({ id, current }) =>
      qualityChecks.findLast((check) => check.ringId === id && check.version === current.version)?.result === "pass");
    if (!allPassed) return { ...order, qualityChecks };
    const next = { ...order, qualityChecks, readyAt: at };
    return finalPaymentDue(next) === 0 ? { ...next, invoice: { quoteVersion: quote.version, issuedAt: at, total: quote.total } } : next;
  }
  if (event.type === "record-p3") {
    const quote = activeProductionQuote(order);
    const attempts = order.finalPaymentAttempts ?? [];
    const due = finalPaymentDue(order);
    if (!quote || event.quoteVersion !== quote.version || !order.readyAt || order.invoice || now < Date.parse(order.readyAt) ||
      event.method !== "PAYOS" || !due || event.amount !== due || !event.id.trim() ||
      (attempts.length && now < Date.parse(attempts[attempts.length - 1].at)) ||
      order.payments.some(({ id }) => id === event.id) || attempts.some(({ id }) => id === event.id)) return order;
    const attempt: P3Attempt = { id: event.id, quoteVersion: quote.version, amount: due, outcome: event.outcome, method: "PAYOS", at };
    return { ...order, finalPaymentAttempts: [...attempts, attempt],
      ...(event.outcome === "succeeded" && { invoice: { quoteVersion: quote.version, issuedAt: at, total: quote.total } }) };
  }
  if (order.productionLock) return order;
  const { quote, confirmation } = order;
  switch (event.type) {
    case "set-fulfillment": {
      if (quote || order.fulfillment) return order;
      const mode = event.fulfillment.method;
      if (mode === "PICKUP") return { ...order, fulfillment: { method: "PICKUP" } };
      const address = event.fulfillment.address.trim();
      return address && address.length <= 300 ? { ...order, fulfillment: { method: "DELIVERY", address } } : order;
    }
    case "submit-design":
    case "review-design": {
      const ring = order.rings.find(({ id }) => id === event.ringId);
      if (!ring || ring.current.version !== event.version) return order;
      const { current } = ring;
      let next: RingReview;
      if (event.type === "submit-design") {
        const lastReview = ring.previous.at(-1)?.review;
        if (current.state !== "draft" || (lastReview && now < Date.parse(lastReview.at)) ||
          now < Date.parse(lastOrderChangeReviewAt(order) ?? "")) return order;
        if (ring.package === "fingerprint" && !Object.entries(FINGERPRINT_TRANSFORM_RANGES).every(([key, { min, max }]) => {
          const value = event.transform[key as keyof Transform];
          return value >= min && value <= max;
        })) return order;
        const start = event.soundWaveStartMs;
        if (ring.package === "soundwave" && event.soundWaveDurationMs !== undefined &&
          (!Number.isSafeInteger(event.soundWaveDurationMs) || start === undefined || !Number.isSafeInteger(start) ||
            start < 0 || start + 3000 > event.soundWaveDurationMs)) return order;
        next = { ...ring, current: { ...current, state: "submitted", submittedAt: at, transform: { ...event.transform }, soundWaveStartMs: start } };
      } else {
        if (current.state !== "submitted" || (current.submittedAt && now < Date.parse(current.submittedAt))) return order;
        const reason = event.reason?.trim();
        const review = { decision: event.decision, at, reason };
        if (event.decision === "approved") next = { ...ring, current: { ...current, state: "approved", review } };
        else {
          if (!reason || reason.length > 1000) return order;
          next = {
            ...ring,
            previous: [...ring.previous, { ...current, state: "superseded", review }],
            current: { version: current.version + 1, size: current.size, state: "draft",
              transform: { ...current.transform }, soundWaveStartMs: current.soundWaveStartMs },
          };
        }
      }
      return { ...order, rings: order.rings.map((entry) => entry === ring ? next : entry) };
    }
    case "issue-quote": {
      if (!order.fulfillment || !readyForFinalQuote(order) || !versionsMatch(order, event.ringVersions) ||
        event.approvedChangeId !== approvedOrderChangeId(order) ||
        event.previousVersion !== order.lastQuoteVersion || (quote && now < Date.parse(quote.issuedAt)) ||
        now < Date.parse(lastOrderChangeReviewAt(order) ?? "") ||
        order.rings.some(({ current }) => current.review && now < Date.parse(current.review.at)) ||
        !Number.isSafeInteger(event.total) || event.total < 1) return order;
      const version = order.lastQuoteVersion + 1;
      return {
        ...order, lastQuoteVersion: version, confirmation: undefined,
        quote: { version, total: event.total, issuedAt: at, ringVersions: currentRingVersions(order),
          fulfillment: { ...order.fulfillment }, approvedChangeId: event.approvedChangeId,
          ...(event.certifiedStones && { certifiedStones: structuredClone(event.certifiedStones) }),
          ...(event.benefits && { benefits: structuredClone(event.benefits) }) },
        previousQuotes: quote ? [...order.previousQuotes, { quote, confirmation }] : order.previousQuotes,
      };
    }
    case "confirm-quote":
      if (!quote || confirmation || event.quoteVersion !== quote.version || !versionsMatch(order, quote.ringVersions) || now < Date.parse(quote.issuedAt)) return order;
      return { ...order, confirmation: { quoteVersion: quote.version, confirmedAt: at, ringVersions: { ...quote.ringVersions } } };
    case "record-p2": {
      const due = secondPaymentDue(order);
      if (!confirmation || quote?.version !== event.quoteVersion || confirmation.quoteVersion !== quote.version ||
        !versionsMatch(order, confirmation.ringVersions) || now < Date.parse(confirmation.confirmedAt) ||
        !due || event.amount !== due || !event.id.trim() || order.payments.some(({ id }) => id === event.id)) return order;
      return { ...order, payments: [...order.payments, { id: event.id, quoteVersion: event.quoteVersion, amount: due, outcome: event.outcome, at }] };
    }
    case "authorize-production":
      if (!confirmation || quote?.version !== event.quoteVersion || confirmation.quoteVersion !== quote.version ||
        now < Date.parse(confirmation.confirmedAt) || !readyForFinalQuote(order) || !versionsMatch(order, quote.ringVersions) ||
        !versionsMatch(order, confirmation.ringVersions) || secondPaymentDue(order) !== 0 ||
        order.payments.some((payment) => payment.outcome === "succeeded" && now < Date.parse(payment.at))) return order;
      return { ...order, productionLock: { quoteVersion: quote.version, ringVersions: { ...quote.ringVersions }, at,
        ...(quote.certifiedStones && { certifiedStones: structuredClone(quote.certifiedStones) }) } };
  }
}

export function personalizedOrderStatus(order: PersonalizedOrder, fallback: PrototypeOrderStatus, hasConfirmedDate: boolean): PrototypeOrderStatus {
  if (order.handover) return "completed";
  if (order.readyAt) return !order.invoice ? "final-payment" : hasConfirmedDate ? "receive-scheduled" : "choose-receive-date";
  if (order.productionStartedAt) return "production";
  if (order.productionLock) return "production-authorized";
  if (pendingOrderChange(order)) return "order-change-review";
  if (order.quote) return !order.confirmation ? "confirm-quote" : secondPaymentDue(order) ? "deposit-2" : "awaiting-production";
  if (readyForFinalQuote(order)) return "waiting-quote";
  if (order.rings.some(({ current, previous }) => current.state === "draft" && previous.length > 0)) return "design-changes";
  return fallback;
}
