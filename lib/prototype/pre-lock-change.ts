import { SIZE_OPTIONS, type RingSize } from "../../components/shop-3d/ring-studio-config.ts";
import type { PrototypeOrderItem, PrototypeOrderRecord } from "./orders";
import type { PlainFulfillment } from "./plain-order";
import { plainProductionLock } from "./plain-cancellation.ts";
import { isMemoryEligible } from "./order-benefits.ts";
import { LIFETIME_POLISHING, quoteRingBenefits, type RingBenefitSelections } from "./ring-benefit-options.ts";

export type OrderChange =
  | { kind: "size"; ringId: string; size: RingSize }
  | { kind: "care" | "memory"; ringId: string; enabled: boolean }
  | { kind: "receiving"; fulfillment: PlainFulfillment };

type ChangeRequest = {
  id: string;
  change: OrderChange;
  previous: OrderChange | undefined;
  requestedAt: string;
  review?: { decision: "approved" | "rejected"; reason?: string; at: string };
};

export type OrderChangeReview = {
  requests: ChangeRequest[];
  benefits?: RingBenefitSelections;
};

export type QuotedRingConfigurations = Record<string, { version: number; size: string }>;

export function plainQuoteRings(items: PrototypeOrderItem[], review?: OrderChangeReview): QuotedRingConfigurations {
  return Object.fromEntries(items.map(({ id, size }) => {
    const revisions = review?.requests.filter(({ change, review }) =>
      change.kind === "size" && change.ringId === id && review?.decision === "approved").length ?? 0;
    return [id, { version: 1 + revisions, size }];
  }));
}

export type OrderChangeEvent =
  | { type: "request-change"; id: string; change: OrderChange }
  | { type: "review-change"; id: string; decision: "approved" | "rejected"; reason?: string };

export function pendingOrderChange(order: { changeReview?: OrderChangeReview }) {
  const latest = order.changeReview?.requests.at(-1);
  if (latest && !latest.review) return latest;
}

export function lastOrderChangeReviewAt(order: { changeReview?: OrderChangeReview }) {
  return order.changeReview?.requests.at(-1)?.review?.at;
}

export function approvedOrderChangeId(order: { changeReview?: OrderChangeReview }) {
  return order.changeReview?.requests.findLast(({ review }) => review?.decision === "approved")?.id;
}

export function canRequestOrderChange({ plain, personalized }: PrototypeOrderRecord) {
  if (plain) return !plainProductionLock(plain) && !plain.productionStartedAt && !plain.readyAt && !plain.payment && !plain.handover &&
    !plain.cancellations?.length;
  return !!personalized && personalized.p1Paid > 0 && !personalized.productionLock &&
    !personalized.productionStartedAt && !personalized.readyAt && !personalized.handover;
}

export function orderChangeBenefits(record: PrototypeOrderRecord) {
  const workflow = record.plain ?? record.personalized;
  if (workflow?.quote?.benefits) return workflow.quote.benefits;
  return workflow?.changeReview?.benefits ?? record.provisionalQuote?.benefits;
}

function previousTerms(record: PrototypeOrderRecord, change: OrderChange): OrderChange | undefined {
  if (change.kind === "receiving") {
    const fulfillment = record.plain?.fulfillment ?? record.personalized?.fulfillment;
    if (fulfillment) return { kind: "receiving", fulfillment };
    return;
  }
  const ring = record.items.find(({ id }) => id === change.ringId);
  if (!ring) return;
  if (change.kind === "size") return { kind: "size", ringId: ring.id, size: ring.size as RingSize };
  const benefits = orderChangeBenefits(record)?.[ring.id];
  return { kind: change.kind, ringId: ring.id, enabled: change.kind === "care"
    ? benefits?.maintenancePlan === LIFETIME_POLISHING.code : benefits?.memoryEnabled === true };
}

function validChange(record: PrototypeOrderRecord, change: OrderChange, previous: OrderChange | undefined): OrderChange | undefined {
  if (change.kind === "receiving") {
    const current = previous?.kind === "receiving" ? previous.fulfillment : undefined;
    if (change.fulfillment.method === "PICKUP") {
      return current?.method !== "PICKUP" ? { kind: "receiving", fulfillment: { method: "PICKUP" } } : undefined;
    }
    if (change.fulfillment.method !== "DELIVERY" || typeof change.fulfillment.address !== "string") return;
    const address = change.fulfillment.address.trim();
    if (!address || address.length > 300 || (current?.method === "DELIVERY" && current.address === address)) return;
    return { kind: "receiving", fulfillment: { method: "DELIVERY", address } };
  }
  const ring = record.items.find(({ id }) => id === change.ringId);
  if (!ring) return;
  if (change.kind === "size") return SIZE_OPTIONS.includes(change.size) && ring.size !== change.size ? change : undefined;
  if (change.kind !== "memory" && change.kind !== "care") return;
  if (change.kind === "memory" && !isMemoryEligible(ring)) return;
  if (typeof change.enabled === "boolean" && previous && "enabled" in previous && previous.enabled !== change.enabled) return change;
}

export function applyOrderChange(record: PrototypeOrderRecord, event: OrderChangeEvent, at: string): PrototypeOrderRecord {
  const workflow = record.plain ?? record.personalized;
  const now = Date.parse(at);
  if (!workflow || !Number.isFinite(now) || !canRequestOrderChange(record)) return record;
  const pending = pendingOrderChange(workflow);
  const state = workflow.changeReview ?? { requests: [] };
  const withReview = (changeReview: OrderChangeReview) => record.plain
    ? { ...record, plain: { ...record.plain, changeReview } }
    : { ...record, personalized: { ...record.personalized!, changeReview } };

  if (event.type === "request-change") {
    if (pending || !event.id.trim() || state.requests.some(({ id }) => id === event.id)) return record;
    const latest = state.requests.at(-1);
    const timestamps = [record.createdAt, latest?.review?.at, workflow.quote?.issuedAt,
      record.plain?.confirmation?.at, record.personalized?.confirmation?.confirmedAt, record.personalized?.payments.at(-1)?.at];
    if (timestamps.some((value) => value && now < Date.parse(value))) return record;
    const previous = previousTerms(record, event.change);
    const change = validChange(record, event.change, previous);
    if (!change) return record;
    return withReview({ ...state, requests: [...state.requests, { id: event.id, change, previous, requestedAt: at }] });
  }

  if (!pending || pending.id !== event.id || now < Date.parse(pending.requestedAt)) return record;
  if (event.decision !== "approved" && event.decision !== "rejected") return record;
  const reason = event.reason?.trim();
  if ((event.decision === "rejected" && !reason) || (reason && reason.length > 1000)) return record;
  const requests = [...state.requests.slice(0, -1), { ...pending, review: { decision: event.decision, reason, at } }];
  if (event.decision === "rejected") return withReview({ ...state, requests });

  const { change } = pending;
  const benefits = { ...orderChangeBenefits(record) };
  let total = workflow.quote?.total ?? record.personalized?.estimate ?? record.total;
  if (change.kind === "care" || change.kind === "memory") {
    const prior = benefits[change.ringId];
    const next = change.kind === "care"
      ? quoteRingBenefits({ ...prior, maintenancePlan: change.enabled ? LIFETIME_POLISHING.code : undefined })
      : { ...prior, memoryEnabled: change.enabled || undefined };
    if (change.kind === "care") {
      const priorPrice = prior?.maintenancePlan ? prior.maintenancePrice ?? LIFETIME_POLISHING.price : 0;
      total += (next.maintenancePrice ?? 0) - priorPrice;
      if (!Number.isSafeInteger(total) || total <= 0) return record;
    }
    if (next.memoryEnabled || next.maintenancePlan) benefits[change.ringId] = next;
    else delete benefits[change.ringId];
  }
  const changeReview = { requests, benefits };
  const updateSize = change.kind === "size" ? change : undefined;
  const items = updateSize ? record.items.map((item) => item.id !== updateSize.ringId ? item : {
    ...item, size: updateSize.size, personalizationConfirmed: false,
  }) : record.items;

  if (record.plain) {
    const { plain } = record;
    const { quote, confirmation } = plain;
    return { ...record, items, total, plain: {
      ...plain, changeReview, quote: undefined, confirmation: undefined,
      fulfillment: change.kind === "receiving" ? change.fulfillment : plain.fulfillment,
      pastQuotes: quote ? [...plain.pastQuotes ?? [], {
        ...quote, confirmedAt: confirmation?.at,
        fulfillment: quote.fulfillment ?? plain.fulfillment,
        rings: quote.rings ?? plainQuoteRings(record.items, plain.changeReview),
      }] : plain.pastQuotes,
    } };
  }
  const order = record.personalized!;
  const { quote, confirmation } = order;
  const rings = updateSize ? order.rings.map((ring) => {
    if (ring.id !== updateSize.ringId) return ring;
    const { version, transform, soundWaveStartMs } = ring.current;
    return { ...ring,
      previous: [...ring.previous, { ...ring.current, state: "superseded" as const,
        size: ring.current.size ?? (pending.previous?.kind === "size" ? pending.previous.size : undefined) }],
      current: { version: version + 1, size: updateSize.size, state: ring.package === "none" ? "review-not-required" as const : "draft" as const,
        transform: { ...transform }, soundWaveStartMs },
    };
  }) : order.rings;
  return { ...record, items, total, personalized: {
    ...order, changeReview, rings, estimate: total, quote: undefined, confirmation: undefined,
    fulfillment: change.kind === "receiving" ? change.fulfillment : order.fulfillment,
    previousQuotes: quote ? [...order.previousQuotes, { quote, confirmation }] : order.previousQuotes,
  } };
}
