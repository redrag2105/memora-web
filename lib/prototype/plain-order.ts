import type { PersonalizedOrder } from "./personalized-order";
import type { RingBenefitSelections } from "./order-benefits";
import { approvedOrderChangeId, lastOrderChangeReviewAt, pendingOrderChange, type OrderChangeReview, type QuotedRingConfigurations } from "./pre-lock-change.ts";
import { applyPlainCancellation, isPlainCancellationEvent, plainProductionLock, type PlainCancellation, type PlainCancellationEvent } from "./plain-cancellation.ts";
import type { CertifiedSelection } from "./certified-gemstones";

export type PlainFulfillment = { method: "PICKUP" } | { method: "DELIVERY"; address: string };
type Quote = { id: string; total: number; issuedAt: string; benefits?: RingBenefitSelections;
  fulfillment?: PlainFulfillment; rings?: QuotedRingConfigurations; approvedChangeId?: string; certifiedStones?: CertifiedSelection[] };
type NoticeResponse = { choice: "available" | "change-date"; at: string };
type DeliveryWindow = { from: string; to: string; proposedAt: string; response?: NoticeResponse };
type DeliveryTerms = { cutoffAt: string; holdExpiresAt?: string; reminderResponse?: NoticeResponse; window?: DeliveryWindow;
  publication?: { reference: string; at: string } };
type Rebooking = {
  requestedAt: string;
  review?: { decision: "waive" | "charge"; at: string; reference: string; amount: number; policy: string; publicationReference?: string };
  acceptedAt?: string;
  payment?: { reference: string; amount: number; at: string };
};
type QrRecovery = { requestedAt: string; expiresAt: string; verification?: { reference: string; at: string } };
export type Appointment = {
  id: string; date: string; credential: string; bookedAt: string; delivery?: DeliveryTerms;
  rebooking?: Rebooking; qrRecovery?: QrRecovery; previousCredentials?: string[]; qrVerificationReferences?: string[]; qrReissuedAt?: string;
};

export type OrderReceiving = {
  appointment?: Appointment;
  pastAppointments?: Appointment[];
  handover?: { appointmentId: string; reference: string; at: string; ringItemIds?: string[] };
};

export type OrderReceivingEvent =
  | { type: "book-date"; id: string; date: string; credential: string }
  | { type: "propose-delivery-window"; appointmentId: string; from: string; to: string }
  | { type: "respond-delivery-notice"; appointmentId: string; notice: "reminder" | "window"; choice: NoticeResponse["choice"] }
  | { type: "record-handover"; appointmentId: string; credential: string; reference: string; ringItemIds?: string[] }
  | ReceivingExceptionEvent;

type ReceivingExceptionEvent =
  | { type: "record-delivery-publication"; appointmentId: string; reference: string }
  | { type: "request-late-rebooking"; appointmentId: string }
  | { type: "review-rebooking-fee"; appointmentId: string; decision: "waive" | "charge"; reference: string }
  | { type: "accept-rebooking-fee"; appointmentId: string; feeReference: string }
  | { type: "settle-rebooking-fee"; appointmentId: string; feeReference: string; reference: string; amount: number; method: "PAYOS" }
  | { type: "request-qr-recovery"; appointmentId: string }
  | { type: "verify-qr-recovery"; appointmentId: string; requestedAt: string; reference: string }
  | { type: "rotate-receiving-qr"; appointmentId: string; verificationReference: string; credential: string };

const receivingEvents = {
  "book-date": true, "propose-delivery-window": true, "respond-delivery-notice": true, "record-handover": true,
  "record-delivery-publication": true, "request-late-rebooking": true, "review-rebooking-fee": true,
  "accept-rebooking-fee": true, "settle-rebooking-fee": true, "request-qr-recovery": true,
  "verify-qr-recovery": true, "rotate-receiving-qr": true,
} satisfies Record<OrderReceivingEvent["type"], true>;

export function isReceivingEvent(event: { type: string }): event is OrderReceivingEvent {
  return Object.prototype.hasOwnProperty.call(receivingEvents, event.type);
}

export function isCustomerReceivingEvent(event: { type: string }) {
  return event.type === "book-date" || event.type === "respond-delivery-notice" ||
    event.type === "request-late-rebooking" || event.type === "accept-rebooking-fee" ||
    event.type === "settle-rebooking-fee" || event.type === "request-qr-recovery" || event.type === "rotate-receiving-qr";
}

type ReceivingContext = { fulfillment: PlainFulfillment; readyAt?: string; settledAt?: string; paymentReferences: string[] };

export type PlainOrder = OrderReceiving & {
  fulfillment: PlainFulfillment;
  quote?: Quote;
  pastQuotes?: (Quote & { confirmedAt?: string })[];
  changeReview?: OrderChangeReview;
  confirmation?: { quoteId: string; at: string };
  productionLock?: { quoteId: string; at: string; certifiedStones?: CertifiedSelection[] };
  productionStartedAt?: string;
  readyAt?: string;
  payment?: { quoteId: string; reference: string; amount: number; method: "PAYOS" | "CASH"; at: string };
  cancellations?: PlainCancellation[];
};

export type PlainOrderEvent =
  | { type: "issue-quote"; id: string; total: number; benefits?: RingBenefitSelections; rings?: QuotedRingConfigurations;
    approvedChangeId?: string; certifiedStones?: CertifiedSelection[] }
  | { type: "confirm-quote"; quoteId: string }
  | { type: "authorize-production"; quoteId: string }
  | { type: "start-production"; quoteId: string }
  | { type: "record-final-qc" }
  | { type: "settle-final"; quoteId: string; amount: number; method: "PAYOS" | "CASH"; reference: string }
  | OrderReceivingEvent
  | PlainCancellationEvent;

const localDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const DAY_MS = 86_400_000;
export const PREVIEW_CUTOFF_TIME = "20:00:00+07:00";
const windowTime = /^([01]\d|2[0-3]):[0-5]\d$/;
const PREVIEW_REBOOKING_FEE = 30_000;
const QR_VERIFICATION_MINUTES = 10;

export function vietnamOrderDay(at: string) {
  return localDay.format(new Date(at));
}

function isCalendarDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function addCalendarDays(day: string, delta: number) {
  return new Date(Date.parse(day + "T00:00:00Z") + delta * DAY_MS).toISOString().slice(0, 10);
}

function deliveryCutoff(day: string) {
  return addCalendarDays(day, -1) + "T" + PREVIEW_CUTOFF_TIME;
}

export function deliveryBookingStatus(appointment: Appointment | undefined, settledAt: string | undefined, at: string) {
  if (!appointment) return "unbooked";
  const expiry = appointment.delivery?.holdExpiresAt;
  if (!expiry) return "booked";
  if (settledAt && Date.parse(settledAt) < Date.parse(expiry) && Date.parse(settledAt) <= Date.parse(at)) return "booked";
  return Date.parse(at) < Date.parse(expiry) ? "held" : "expired";
}

export function deliveryChangeRequested(appointment: Appointment | undefined) {
  const delivery = appointment?.delivery;
  return delivery?.reminderResponse?.choice === "change-date" || delivery?.window?.response?.choice === "change-date";
}

export function hasConfirmedReceivingDate(appointment: Appointment | undefined, settledAt: string | undefined, at: string) {
  return deliveryBookingStatus(appointment, settledAt, at) === "booked" && !deliveryChangeRequested(appointment) && !appointment?.rebooking;
}

export function deliveryNoticeActions(appointment: Appointment | undefined, settledAt: string | undefined, at: string) {
  const delivery = appointment?.delivery;
  const now = Date.parse(at);
  if (!appointment || !delivery || !Number.isFinite(now) || now < Date.parse(appointment.bookedAt) ||
    now >= Date.parse(delivery.cutoffAt) || deliveryBookingStatus(appointment, settledAt, at) === "expired" ||
    deliveryChangeRequested(appointment) || appointment.rebooking) return { reminder: false, window: false, propose: false };

  const today = vietnamOrderDay(at);
  const reminderDay = addCalendarDays(appointment.date, -3);
  const onD1 = today === addCalendarDays(appointment.date, -1);
  return {
    reminder: !delivery.window && !delivery.reminderResponse && vietnamOrderDay(appointment.bookedAt) <= reminderDay && today >= reminderDay,
    window: !!delivery.window && now >= Date.parse(delivery.window.proposedAt) && !delivery.window.response,
    propose: onD1 && !!settledAt && Date.parse(settledAt) <= now && !delivery.window,
  };
}

export function canUseReceivingQr(order: OrderReceiving, settledAt: string | undefined, at: string) {
  const { appointment } = order;
  const now = Date.parse(at);
  return !order.handover && !!appointment && !!settledAt && now >= Date.parse(settledAt) &&
    now >= Date.parse(appointment.bookedAt) && appointment.date === vietnamOrderDay(at) &&
    hasConfirmedReceivingDate(appointment, settledAt, at);
}

export function canChangeReceivingDate(order: OrderReceiving, settledAt: string | undefined, at: string) {
  if (order.handover) return false;
  const { appointment } = order;
  const rebooking = appointment?.rebooking;
  if (rebooking) return rebooking.review?.decision === "waive" || !!rebooking.payment;
  return !appointment?.delivery || deliveryBookingStatus(appointment, settledAt, at) === "expired" ||
    deliveryChangeRequested(appointment) || Date.parse(at) < Date.parse(appointment.delivery.cutoffAt);
}

export function canRequestLateRebooking(order: OrderReceiving, settledAt: string | undefined, at: string) {
  const { appointment } = order;
  return !order.handover && !!settledAt && !!appointment?.delivery &&
    hasConfirmedReceivingDate(appointment, settledAt, at) && Date.parse(at) >= Date.parse(appointment.delivery.cutoffAt);
}

export function canAssessPreviewFee(appointment: Appointment) {
  const confirmed = appointment.delivery?.window?.response;
  return !!appointment.rebooking && !!appointment.delivery?.publication && confirmed?.choice === "available" &&
    Date.parse(appointment.delivery.publication.at) <= Date.parse(appointment.rebooking.requestedAt) &&
    Date.parse(confirmed.at) < Date.parse(appointment.delivery.cutoffAt);
}

export function canRecordDeliveryPublication(appointment: Appointment, settledAt: string | undefined, at: string) {
  return !!appointment.delivery?.window && !appointment.delivery.publication && !!settledAt &&
    hasConfirmedReceivingDate(appointment, settledAt, at) && Date.parse(at) >= Date.parse(settledAt) &&
    Date.parse(at) >= Date.parse(appointment.delivery.window.proposedAt) &&
    vietnamOrderDay(at) === addCalendarDays(appointment.date, -1);
}

function credentialUsed(order: OrderReceiving, credential: string) {
  return [order.appointment, ...order.pastAppointments ?? []].some((entry) =>
    entry?.credential === credential || entry?.previousCredentials?.includes(credential));
}

function applyReceivingException(order: OrderReceiving, appointment: Appointment, context: ReceivingContext, event: ReceivingExceptionEvent, at: string): Appointment | undefined {
  const now = Date.parse(at);
  if (now < Date.parse(appointment.bookedAt)) return;
  const { delivery, rebooking, qrRecovery } = appointment;
  switch (event.type) {
    case "record-delivery-publication":
      if (!delivery || !event.reference.trim() || !canRecordDeliveryPublication(appointment, context.settledAt, at)) return;
      return { ...appointment, delivery: { ...delivery, publication: { reference: event.reference, at } } };
    case "request-late-rebooking":
      if (!canRequestLateRebooking(order, context.settledAt, at)) return;
      return { ...appointment, rebooking: { requestedAt: at }, qrRecovery: undefined };
    case "review-rebooking-fee": {
      if (!rebooking || rebooking.review || now < Date.parse(rebooking.requestedAt) || !event.reference.trim() ||
        (event.decision !== "charge" && event.decision !== "waive") ||
        (event.decision === "charge" && !canAssessPreviewFee(appointment))) return;
      const amount = event.decision === "charge" ? PREVIEW_REBOOKING_FEE : 0;
      return { ...appointment, rebooking: { ...rebooking, review: { decision: event.decision, amount, reference: event.reference,
        at, policy: "preview-rebooking-v1", publicationReference: delivery?.publication?.reference } } };
    }
    case "accept-rebooking-fee":
      if (rebooking?.review?.decision !== "charge" || rebooking.acceptedAt ||
        rebooking.review.reference !== event.feeReference || now < Date.parse(rebooking.review.at)) return;
      return { ...appointment, rebooking: { ...rebooking, acceptedAt: at } };
    case "settle-rebooking-fee":
      if (rebooking?.review?.decision !== "charge" || !rebooking.acceptedAt || rebooking.payment ||
        rebooking.review.reference !== event.feeReference || event.amount !== rebooking.review.amount ||
        event.method !== "PAYOS" || !event.reference.trim() || now < Date.parse(rebooking.acceptedAt) ||
        context.paymentReferences.includes(event.reference) ||
        order.pastAppointments?.some((entry) => entry.rebooking?.payment?.reference === event.reference)) return;
      return { ...appointment, rebooking: { ...rebooking, payment: { reference: event.reference, amount: event.amount, at } } };
    case "request-qr-recovery":
    case "verify-qr-recovery":
    case "rotate-receiving-qr":
      if (!canUseReceivingQr(order, context.settledAt, at)) return;
      if (event.type === "request-qr-recovery") {
        if (qrRecovery && now < Date.parse(qrRecovery.expiresAt)) return;
        return { ...appointment, qrRecovery: { requestedAt: at, expiresAt: new Date(now + QR_VERIFICATION_MINUTES * 60_000).toISOString() } };
      }
      if (!qrRecovery || now < Date.parse(qrRecovery.requestedAt) || now >= Date.parse(qrRecovery.expiresAt)) return;
      if (event.type === "verify-qr-recovery") {
        if (qrRecovery.requestedAt !== event.requestedAt || qrRecovery.verification || !event.reference.trim() ||
          appointment.qrVerificationReferences?.includes(event.reference) ||
          order.pastAppointments?.some((entry) => entry.qrVerificationReferences?.includes(event.reference))) return;
        return { ...appointment, qrRecovery: { ...qrRecovery, verification: { reference: event.reference, at } },
          qrVerificationReferences: [...appointment.qrVerificationReferences ?? [], event.reference] };
      }
      if (!qrRecovery.verification || qrRecovery.verification.reference !== event.verificationReference ||
        now < Date.parse(qrRecovery.verification.at) || !event.credential.trim() || credentialUsed(order, event.credential)) return;
      return { ...appointment, credential: event.credential, qrRecovery: undefined, qrReissuedAt: at,
        previousCredentials: [...appointment.previousCredentials ?? [], appointment.credential] };
  }
}

export function createPlainOrder(fulfillment: PlainFulfillment): PlainOrder {
  if (fulfillment.method === "PICKUP") return { fulfillment: { method: "PICKUP" } };
  const address = fulfillment.address.trim();
  if (!address || address.length > 300) throw new Error("Enter a delivery address in Ho Chi Minh City.");
  return { fulfillment: { method: "DELIVERY", address } };
}

export function earliestReceiveDay(order: Pick<ReceivingContext, "fulfillment" | "readyAt">, at: string): string | undefined {
  if (!order.readyAt || !(Date.parse(at) >= Date.parse(order.readyAt))) return;
  const today = vietnamOrderDay(at);
  if (order.fulfillment.method === "PICKUP") return today;
  const readyDay = vietnamOrderDay(order.readyAt);
  const afterReadiness = addCalendarDays(readyDay, 2);
  const tomorrow = addCalendarDays(today, 1);
  const nextOpenDay = Date.parse(at) < Date.parse(deliveryCutoff(tomorrow)) ? tomorrow : addCalendarDays(today, 2);
  return afterReadiness > nextOpenDay ? afterReadiness : nextOpenDay;
}

export function applyReceivingEvent<T extends OrderReceiving>(order: T, context: ReceivingContext, event: OrderReceivingEvent, at: string): T {
  const now = Date.parse(at);
  if (order.handover || !Number.isFinite(now)) return order;
  const { appointment } = order;
  const { settledAt } = context;
  if (event.type === "book-date") {
    const earliest = earliestReceiveDay(context, at);
    const pastAppointments = appointment ? [...order.pastAppointments ?? [], appointment] : [];
    const expired = deliveryBookingStatus(appointment, settledAt, at) === "expired";
    if (!earliest || !canChangeReceivingDate(order, settledAt, at) ||
      (settledAt && now < Date.parse(settledAt)) || !isCalendarDay(event.date) || event.date < earliest ||
      !event.id.trim() || !event.credential.trim() || credentialUsed(order, event.credential) ||
      pastAppointments.some((previous) => previous.id === event.id) ||
      (appointment && ((!expired && appointment.date === event.date) || now < Date.parse(appointment.bookedAt)))) return order;
    const next: Appointment = { id: event.id, date: event.date, credential: event.credential, bookedAt: at };
    if (context.fulfillment.method === "DELIVERY") {
      const cutoffAt = deliveryCutoff(event.date);
      const holdExpiresAt = settledAt ? undefined : new Date(Math.min(now + DAY_MS, Date.parse(cutoffAt))).toISOString();
      next.delivery = { cutoffAt, holdExpiresAt };
    }
    return { ...order, appointment: next, pastAppointments };
  }

  if (event.type === "propose-delivery-window" || event.type === "respond-delivery-notice") {
    if (!appointment?.delivery || appointment.id !== event.appointmentId) return order;
    const actions = deliveryNoticeActions(appointment, settledAt, at);
    const delivery = { ...appointment.delivery };
    if (event.type === "propose-delivery-window") {
      if (!actions.propose || !windowTime.test(event.from) || !windowTime.test(event.to) || event.from >= event.to) return order;
      delivery.window = { from: event.from, to: event.to, proposedAt: at };
    } else {
      if (!actions[event.notice] || (event.choice !== "available" && event.choice !== "change-date")) return order;
      const response = { choice: event.choice, at };
      if (event.notice === "reminder") delivery.reminderResponse = response;
      else if (delivery.window) delivery.window = { ...delivery.window, response };
    }
    return { ...order, appointment: { ...appointment, delivery } };
  }

  if (event.type !== "record-handover") {
    if (!appointment || appointment.id !== event.appointmentId) return order;
    const updated = applyReceivingException(order, appointment, context, event, at);
    return updated ? { ...order, appointment: updated } : order;
  }

  if (!appointment || !canUseReceivingQr(order, settledAt, at) || event.appointmentId !== appointment.id ||
    event.credential !== appointment.credential || !event.reference.trim()) return order;
  return { ...order, handover: { appointmentId: appointment.id, reference: event.reference, at,
    ...(event.ringItemIds && { ringItemIds: [...event.ringItemIds] }) } };
}

export function applyPersonalizedReceivingEvent(order: PersonalizedOrder, event: OrderReceivingEvent, at: string): PersonalizedOrder {
  const { readyAt, quote, productionLock, invoice } = order;
  if (!readyAt || !quote || !productionLock || quote.version !== productionLock.quoteVersion) return order;
  const settledAt = invoice?.quoteVersion === quote.version ? invoice.issuedAt : undefined;
  if (event.type === "record-handover") {
    const ringIds = Object.keys(productionLock.ringVersions);
    if (event.ringItemIds?.length !== ringIds.length || !ringIds.every((id) => event.ringItemIds?.includes(id))) return order;
  }
  const paymentReferences = [...order.payments, ...order.finalPaymentAttempts ?? []].map(({ id }) => id);
  return applyReceivingEvent(order, { fulfillment: quote.fulfillment, readyAt, settledAt, paymentReferences }, event, at);
}

export function plainOrderStatus(order: PlainOrder, at = new Date().toISOString()) {
  if (order.handover) return "completed";
  const cancellation = order.cancellations?.at(-1);
  if (cancellation?.closure) return "cancelled";
  if (cancellation?.decision?.result === "approved") return "cancellation-processing";
  if (cancellation && !cancellation.decision) return "cancellation-review";
  if (pendingOrderChange(order)) return "order-change-review";
  if (!order.quote) return "waiting-quote";
  if (!order.confirmation) return "confirm-quote";
  if (!order.readyAt) return order.productionStartedAt ? "production" : order.productionLock ? "production-authorized" : "awaiting-production";
  if (!order.payment) return "final-payment";
  const rebooking = rebookingStatus(order);
  if (rebooking) return rebooking;
  return hasConfirmedReceivingDate(order.appointment, order.payment.at, at) ? "receive-scheduled" : "choose-receive-date";
}

export function rebookingStatus(order: OrderReceiving) {
  const rebooking = order.appointment?.rebooking;
  if (!rebooking || order.handover) return;
  if (!rebooking.review) return "date-change-review" as const;
  if (rebooking.review.decision === "charge" && !rebooking.payment) return "rebooking-fee" as const;
}

export function applyPlainOrderEvent(order: PlainOrder, event: PlainOrderEvent, at: string): PlainOrder {
  const now = Date.parse(at);
  if (order.handover || !Number.isFinite(now)) return order;
  if (isPlainCancellationEvent(event)) return applyPlainCancellation(order, event, at);
  if (order.cancellations?.at(-1)?.decision?.result === "approved" || pendingOrderChange(order)) return order;
  const { quote, confirmation, productionStartedAt, readyAt, payment, appointment } = order;
  if (isReceivingEvent(event)) return applyReceivingEvent(order, {
    fulfillment: order.fulfillment, readyAt, settledAt: payment?.at, paymentReferences: payment ? [payment.reference] : [],
  }, event, at);
  switch (event.type) {
    case "issue-quote":
      if (confirmation || !event.id.trim() || !Number.isSafeInteger(event.total) || event.total < 1 ||
        event.approvedChangeId !== approvedOrderChangeId(order) ||
        now < Date.parse(lastOrderChangeReviewAt(order) ?? "") ||
        order.pastQuotes?.some((previous) => previous.id === event.id) ||
        (quote && (event.id === quote.id || now < Date.parse(quote.issuedAt)))) return order;
      return { ...order, quote: { id: event.id, total: event.total, issuedAt: at,
        fulfillment: { ...order.fulfillment }, ...(event.rings && { rings: structuredClone(event.rings) }),
        approvedChangeId: event.approvedChangeId,
        ...(event.certifiedStones && { certifiedStones: structuredClone(event.certifiedStones) }),
        ...(event.benefits && { benefits: structuredClone(event.benefits) }) },
        ...(quote && { pastQuotes: [...order.pastQuotes ?? [], quote] }) };
    case "confirm-quote":
      if (!quote || confirmation || quote.id !== event.quoteId || now < Date.parse(quote.issuedAt)) return order;
      return { ...order, confirmation: { quoteId: quote.id, at } };
    case "authorize-production":
      if (plainProductionLock(order) || productionStartedAt || readyAt ||
        !confirmation || confirmation.quoteId !== quote?.id || event.quoteId !== quote.id || now < Date.parse(confirmation.at)) return order;
      return { ...order, productionLock: { quoteId: quote.id, at,
        ...(quote.certifiedStones && { certifiedStones: structuredClone(quote.certifiedStones) }) } };
    case "start-production":
      if (!order.productionLock || productionStartedAt || readyAt || event.quoteId !== order.productionLock.quoteId ||
        event.quoteId !== quote?.id || confirmation?.quoteId !== quote.id || now < Date.parse(order.productionLock.at)) return order;
      return { ...order, productionStartedAt: at };
    case "record-final-qc":
      if (!productionStartedAt || !confirmation || confirmation.quoteId !== quote?.id ||
        readyAt || now < Date.parse(productionStartedAt)) return order;
      return { ...order, readyAt: at };
    case "settle-final":
      if (!readyAt || now < Date.parse(readyAt) || payment || !quote || confirmation?.quoteId !== quote.id ||
        event.quoteId !== quote.id || event.amount !== quote.total || !event.reference.trim() ||
        (event.method === "CASH" && (order.fulfillment.method !== "PICKUP" || appointment?.date !== vietnamOrderDay(at))) ||
        (event.method !== "CASH" && event.method !== "PAYOS")) return order;
      return { ...order, payment: { quoteId: quote.id, amount: event.amount, reference: event.reference, method: event.method, at } };
  }
}
