import type { PlainOrder } from "./plain-order";

type LockedStage = "authorized" | "in-production" | "ready-for-handover";
type Approval = {
  result: "approved";
  at: string;
  reason?: string;
  stage: "before-lock" | LockedStage;
  stageFee: number;
  credit: number;
  deduction: number;
  refund: number;
  paymentReference?: string;
};
type RefundEvidence = { reference: string; amount: number };
type FeeTerms = { stageFee: number; paymentReference: string };

export type PlainCancellation = {
  request: { id: string; at: string; lockQuoteId?: string; reason?: string };
  decision?: Approval | { result: "declined"; at: string; reason: string };
  closure?: { at: string; evidence?: string; refund?: RefundEvidence };
};

export type PlainCancellationEvent =
  | { type: "request-cancellation"; id: string; lockQuoteId?: string; reason?: string }
  | { type: "review-cancellation"; requestId: string; decision: "approved"; reason: string;
    stage: LockedStage; appointmentId?: string; terms?: FeeTerms }
  | { type: "review-cancellation"; requestId: string; decision: "declined"; reason: string }
  | { type: "close-cancellation"; requestId: string; evidence: string; refund?: RefundEvidence };

export function plainProductionLock(order: PlainOrder) {
  if (order.productionLock) return order.productionLock;
  // Older local orders recorded production start without a separate lock event.
  if (order.productionStartedAt && order.quote && order.confirmation?.quoteId === order.quote.id) {
    return { quoteId: order.quote.id, at: order.productionStartedAt };
  }
}

export function canRequestPlainCancellation(order: PlainOrder) {
  const last = order.cancellations?.at(-1);
  const hasActivity = order.productionStartedAt || order.readyAt || order.payment || order.appointment;
  return !order.handover && (!last || last.decision?.result === "declined") &&
    (!hasActivity || !!plainProductionLock(order));
}

export function plainCancellationStage(order: PlainOrder): LockedStage {
  if (order.readyAt) return "ready-for-handover";
  return order.productionStartedAt ? "in-production" : "authorized";
}

export function cancellationNeedsReconciliation(order: PlainOrder) {
  return order.payment?.method === "CASH" || !!order.appointment?.rebooking?.payment ||
    !!order.pastAppointments?.some((entry) => entry.rebooking?.payment);
}

export function isPlainCancellationEvent(event: { type: string }): event is PlainCancellationEvent {
  return event.type === "request-cancellation" || event.type === "review-cancellation" || event.type === "close-cancellation";
}

export function applyPlainCancellation(order: PlainOrder, event: PlainCancellationEvent, at: string): PlainOrder {
  const now = Date.parse(at);
  const lock = plainProductionLock(order);
  const cases = order.cancellations ?? [];
  const latest = cases.at(-1);
  if (event.type === "request-cancellation") {
    const id = event.id.trim();
    const reason = event.reason?.trim();
    if (!canRequestPlainCancellation(order) || event.lockQuoteId !== lock?.quoteId ||
      !id || cases.some(({ request }) => request.id === id) || (lock && !reason) || (reason && reason.length > 1000) ||
      [lock?.at, order.quote?.issuedAt, order.confirmation?.at, latest?.decision?.at].some((value) => value && now < Date.parse(value))) return order;

    const request = { id, at, lockQuoteId: lock?.quoteId, reason };
    const entry: PlainCancellation = lock ? { request } : {
      request, decision: { result: "approved", stage: "before-lock", at, stageFee: 0, credit: 0, deduction: 0, refund: 0 },
      closure: { at },
    };
    return { ...order, cancellations: [...cases, entry] };
  }

  if (!latest || latest.request.id !== event.requestId || !lock || lock.quoteId !== latest.request.lockQuoteId ||
    order.handover || !Number.isFinite(now) || now < Date.parse(latest.request.at)) return order;
  const save = (entry: PlainCancellation): PlainOrder => ({ ...order, cancellations: [...cases.slice(0, -1), entry] });
  const { payment, appointment } = order;

  if (event.type === "review-cancellation") {
    const reason = event.reason.trim();
    if (latest.decision || !reason || reason.length > 1000) return order;
    if (event.decision === "declined") return save({ ...latest, decision: { result: "declined", reason, at } });
    if (event.decision !== "approved" || cancellationNeedsReconciliation(order) ||
      [order.productionStartedAt, order.readyAt, payment?.at, appointment?.bookedAt].some((value) => value && now < Date.parse(value))) return order;

    const stage = plainCancellationStage(order);
    const credit = payment?.amount ?? 0;
    const { terms } = event;
    if (event.stage !== stage || event.appointmentId !== appointment?.id || !Number.isSafeInteger(credit) || credit < 0 ||
      (payment && (payment.quoteId !== lock.quoteId || !payment.reference.trim() || credit === 0)) ||
      (credit > 0 && !terms) ||
      (terms && (terms.paymentReference !== payment?.reference ||
        !Number.isSafeInteger(terms.stageFee) || terms.stageFee < 0))) return order;
    const stageFee = terms?.stageFee ?? 0;
    const deduction = Math.min(credit, stageFee);
    const updated = save({ ...latest, decision: {
      result: "approved", at, reason, stage, stageFee, credit, deduction, refund: credit - deduction, paymentReference: payment?.reference,
    } });
    return appointment ? { ...updated, appointment: undefined, pastAppointments: [...order.pastAppointments ?? [], appointment] } : updated;
  }

  const { decision } = latest;
  const evidence = event.evidence.trim();
  const reference = event.refund?.reference.trim();
  if (latest.closure || decision?.result !== "approved" || now < Date.parse(decision.at) || !evidence ||
    decision.credit !== (payment?.amount ?? 0) || decision.paymentReference !== payment?.reference ||
    cancellationNeedsReconciliation(order) ||
    (decision.refund > 0 && (!reference || reference === payment?.reference || event.refund?.amount !== decision.refund)) ||
    (decision.refund === 0 && event.refund)) return order;
  return save({ ...latest, closure: { at, evidence, ...(reference && { refund: { reference, amount: decision.refund } }) } });
}
