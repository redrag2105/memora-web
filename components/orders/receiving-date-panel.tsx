"use client";

import { useEffect, useId, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatVND } from "@/lib/formatters";
import { orderReference } from "@/lib/prototype/orders";
import {
  canAssessPreviewFee, canChangeReceivingDate, canRecordDeliveryPublication, canRequestLateRebooking, canUseReceivingQr,
  deliveryBookingStatus, deliveryChangeRequested, deliveryNoticeActions,
  earliestReceiveDay, PREVIEW_CUTOFF_TIME, vietnamOrderDay, type Appointment, type OrderReceiving, type OrderReceivingEvent, type PlainFulfillment,
} from "@/lib/prototype/plain-order";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });
const deadlineFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const button = cn(tw.btnPrimary, "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center px-5 py-2.5 text-center disabled:cursor-not-allowed disabled:opacity-50");
type SaveReceiving = (event: OrderReceivingEvent) => Promise<boolean>;

export function useReceivingClock(appointment: Appointment | undefined, readyAt?: string, settledAt?: string, reservationExpiry?: number) {
  const [at, setAt] = useState(() => new Date().toISOString());
  const cutoff = appointment?.delivery?.cutoffAt;
  const expiry = appointment?.delivery?.holdExpiresAt;
  const proposedAt = appointment?.delivery?.window?.proposedAt;
  const bookedAt = appointment?.bookedAt;
  const recoveryExpiry = appointment?.qrRecovery?.expiresAt;
  useEffect(() => {
    let timer: number;
    function refresh() {
      const now = new Date();
      const day = vietnamOrderDay(now.toISOString());
      window.clearTimeout(timer);
      setAt(now.toISOString());
      const midnight = Date.parse(`${day}T00:00:00+07:00`) + 86_400_000;
      const next = Math.min(midnight, reservationExpiry && reservationExpiry > now.getTime() ? reservationExpiry : midnight,
        ...[cutoff, expiry, recoveryExpiry, day + "T" + PREVIEW_CUTOFF_TIME].flatMap((time) => {
        const deadline = time ? Date.parse(time) : 0;
        return deadline > now.getTime() ? [deadline] : [];
      }));
      timer = window.setTimeout(refresh, Math.max(1, next - now.getTime()));
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [cutoff, expiry, recoveryExpiry, bookedAt, proposedAt, readyAt, settledAt, reservationExpiry]);
  return at;
}

export function ReceivingDatePanel({ order, fulfillment, readyAt, settledAt, at, onSave }: {
  order: OrderReceiving;
  fulfillment: PlainFulfillment;
  readyAt?: string;
  settledAt?: string;
  at: string;
  onSave: SaveReceiving;
}) {
  const [date, setDate] = useState("");
  const headingId = useId();
  const { appointment, handover } = order;
  const pickup = fulfillment.method === "PICKUP";
  const earliest = earliestReceiveDay({ fulfillment, readyAt }, at);
  const canBook = !!earliest && canChangeReceivingDate(order, settledAt, at);
  const state = deliveryBookingStatus(appointment, settledAt, at);
  const changeRequested = deliveryChangeRequested(appointment);
  const actions = deliveryNoticeActions(appointment, settledAt, at);
  const today = vietnamOrderDay(at);
  if (!canBook && !appointment) return null;

  const qrLabel = pickup ? "Pickup QR" : "Delivery QR";
  const delivery = appointment?.delivery;
  const window = delivery?.window;
  const hasCurrentDate = !!appointment && state !== "expired";
  const lateRequest = canRequestLateRebooking(order, settledAt, at);
  const canPublish = !!appointment && canRecordDeliveryPublication(appointment, settledAt, at);
  const fees = [appointment, ...order.pastAppointments ?? []].flatMap((entry) =>
    entry?.rebooking?.payment ? [entry.rebooking.payment] : []);
  const respond = (notice: "reminder" | "window", choice: "available" | "change-date") => {
    if (appointment) onSave({ type: "respond-delivery-notice", appointmentId: appointment.id, notice, choice });
  };
  return (
    <section className="min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7" aria-labelledby={headingId}>
      <h2 id={headingId} className="font-serif text-2xl">{pickup ? "Pickup date" : "Delivery date"}</h2>
      {appointment && <p className="font-medium">{dateFormat.format(new Date(appointment.date + "T00:00:00+07:00"))}</p>}
      {!handover && delivery && (
        <div className="space-y-2 text-sm" role="status">
          {state === "held" && delivery.holdExpiresAt && <p className="font-medium text-amber-800">
            Held until {deadlineFormat.format(new Date(delivery.holdExpiresAt))} (HCMC). Pay the balance by then to confirm this date.
          </p>}
          {state === "expired" && <p className="font-medium text-amber-800">
            Your hold expired. Choose a new delivery date.{settledAt && " Your payment is recorded."}
          </p>}
          {hasCurrentDate && !changeRequested && !appointment.rebooking && <p className="text-shop-muted">
            Changes close {deadlineFormat.format(new Date(delivery.cutoffAt))} (HCMC).
          </p>}
          {changeRequested && <p className="font-medium">Change requested. Choose a new date to update this delivery.</p>}
        </div>
      )}
      {canBook && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={async (event) => {
          event.preventDefault();
          if (date && await onSave({ type: "book-date", date, id: orderReference("DATE-"), credential: orderReference("MEMORA-") })) setDate("");
        }}>
          <label className="w-full max-w-52 space-y-1">
            <span className="block text-sm font-medium">{hasCurrentDate ? "Choose a different date" : "Choose a date"}</span>
            <input type="date" min={earliest} value={date} required onChange={(event) => setDate(event.target.value)}
              className="block min-h-11 w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 text-sm" />
          </label>
          <button type="submit" className={button} disabled={!date || (hasCurrentDate && date === appointment?.date)}>
            {hasCurrentDate ? "Change date" : !pickup && !settledAt ? "Hold date" : "Book date"}
          </button>
        </form>
      )}
      {!handover && hasCurrentDate && !changeRequested && (actions.reminder || delivery?.reminderResponse) && (
        <div className="space-y-2 rounded-xl bg-ring-background p-3 text-sm">
          <p className="font-medium">Delivery reminder · D-3</p>
          {delivery?.reminderResponse ? <p>Availability confirmed.</p> : (
            <>
              <p>Can someone receive your order on the selected day?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={() => respond("reminder", "available")}>Confirm availability</button>
                <button type="button" className={button} onClick={() => respond("reminder", "change-date")}>Request another date</button>
              </div>
            </>
          )}
        </div>
      )}
      {!handover && hasCurrentDate && window && (
        <div className="space-y-2 rounded-xl bg-ring-background p-3 text-sm">
          <p className="font-medium">Proposed delivery window · D-1</p>
          <p>{window.from}–{window.to} (HCMC)</p>
          {window.response ? <p>{window.response.choice === "available" ? "Window confirmed." : "A different date was requested."}</p> :
            actions.window ? <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => respond("window", "available")}>Confirm window</button>
              <button type="button" className={button} onClick={() => respond("window", "change-date")}>Window does not work</button>
            </div> : <p className="text-shop-muted">The reply window has closed.</p>}
        </div>
      )}
      {process.env.NODE_ENV === "development" && appointment && !handover && (actions.propose || canPublish) && (
        <details className="space-y-2 rounded-xl border border-ring-primary/10 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Local delivery preview</summary>
          {actions.propose && <button type="button" className={button} onClick={() => onSave({
            type: "propose-delivery-window", appointmentId: appointment.id, from: "09:00", to: "11:00",
          })}>Show sample D-1 window</button>}
          {canPublish && <button type="button" className={button} onClick={() => onSave({
            type: "record-delivery-publication", appointmentId: appointment.id, reference: orderReference("TRIP-"),
          })}>Record sample trip publication</button>}
        </details>
      )}
      {appointment && !handover && (lateRequest || appointment.rebooking) &&
        <LateRebooking appointment={appointment} onSave={onSave} />}
      {appointment && !handover && state === "booked" && !changeRequested && !appointment.rebooking && (canUseReceivingQr(order, settledAt, at) ? (
        <ReceivingQr appointment={appointment} label={qrLabel} at={at} onSave={onSave} />
      ) : <p className="text-sm text-shop-muted">{appointment.date < today ? "Choose a new receiving date to get a new QR." : "Your QR is available here on the booked day once payment is recorded."}</p>)}
      {fees.length > 0 && (
        <details className="space-y-2 rounded-xl border border-ring-primary/10 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Rebooking fee payments</summary>
          <ul className="space-y-2">{fees.map(({ reference, amount }) => <li key={reference}>
            <span>{formatVND(amount)} · PayOS</span>
            <span className="block text-xs text-shop-muted">{reference}</span>
          </li>)}</ul>
        </details>
      )}
      {handover && <p className="text-sm text-shop-muted">Handover recorded · {handover.reference}</p>}
    </section>
  );
}

function LateRebooking({ appointment, onSave }: { appointment: Appointment; onSave: SaveReceiving }) {
  const { rebooking, id: appointmentId } = appointment;
  const review = rebooking?.review;
  const feeReference = review?.reference;
  return (
    <div className="space-y-3 rounded-xl bg-ring-background p-3 text-sm">
      <h3 className="font-medium">Change after cutoff</h3>
      {!rebooking ? (
        <>
          <p>Request a review before choosing a new delivery date.</p>
          <button className={button} type="button" onClick={() => onSave({ type: "request-late-rebooking", appointmentId })}>
            Request date change
          </button>
        </>
      ) : !review ? (
        <>
          <p role="status">Your request is awaiting review. This appointment’s QR is paused.</p>
          {process.env.NODE_ENV === "development" && (
            <details className="space-y-2">
              <summary className="cursor-pointer font-medium">Local fee review</summary>
              <div className="flex flex-wrap gap-2">
                <button className={button} type="button" onClick={() => onSave({
                  type: "review-rebooking-fee", appointmentId, decision: "waive", reference: orderReference("FEE-"),
                })}>Waive sample fee</button>
                {canAssessPreviewFee(appointment) && <button className={button} type="button" onClick={() => onSave({
                  type: "review-rebooking-fee", appointmentId, decision: "charge", reference: orderReference("FEE-"),
                })}>Assess sample fee</button>}
              </div>
            </details>
          )}
        </>
      ) : review.decision === "waive" ? <p role="status">Fee waived. Choose a new delivery date.</p>
        : rebooking.payment ? <p role="status">Rebooking fee paid. Choose a new delivery date.</p>
          : <>
            <p>Rebooking fee · <strong>{formatVND(review.amount)}</strong></p>
            <p className="text-shop-muted">This fee is separate from your order total. Pay online before confirming the replacement date.</p>
            {rebooking.acceptedAt ? <button type="button" className={button} onClick={() => onSave({
              type: "settle-rebooking-fee", appointmentId, feeReference: review.reference,
              amount: review.amount, method: "PAYOS", reference: orderReference("REBOOK-PAY-"),
            })}>Simulate fee payment</button> : feeReference && <button type="button" className={button} onClick={() => onSave({
              type: "accept-rebooking-fee", appointmentId, feeReference,
            })}>Accept rebooking fee</button>}
          </>}
    </div>
  );
}

function ReceivingQr({ appointment, label, at, onSave }: {
  appointment: Appointment; label: string; at: string; onSave: SaveReceiving;
}) {
  const { id: appointmentId, qrRecovery } = appointment;
  const pending = qrRecovery && Date.parse(at) < Date.parse(qrRecovery.expiresAt);
  const verification = pending ? qrRecovery.verification : undefined;
  return (
    <div className="space-y-3">
      <div className="w-fit max-w-full space-y-2 rounded-xl border border-ring-primary/10 bg-white p-3">
        <QRCodeSVG value={appointment.credential} title={label} size={136} className="h-auto max-w-full" />
        <p className="text-sm font-medium">{label}</p>
      </div>
      {appointment.qrReissuedAt && <p role="status" className="text-sm">Replacement QR ready. Use this code for handover.</p>}
      {process.env.NODE_ENV === "development" && (
        <details className="space-y-2 rounded-xl border border-ring-primary/10 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Replace QR · local preview</summary>
          <p className="text-shop-muted">This preview uses a sample email verification. Your receiving date stays the same.</p>
          {verification ? <button className={button} type="button" onClick={() => onSave({
            type: "rotate-receiving-qr", appointmentId, verificationReference: verification.reference,
            credential: orderReference("MEMORA-"),
          })}>Generate replacement QR</button>
            : pending ? <button className={button} type="button" onClick={() => onSave({
              type: "verify-qr-recovery", appointmentId, requestedAt: qrRecovery.requestedAt, reference: orderReference("GUEST-CHECK-"),
            })}>Record sample email verification</button>
              : <button className={button} type="button" onClick={() => onSave({
                type: "request-qr-recovery", appointmentId,
              })}>Request new QR</button>}
        </details>
      )}
    </div>
  );
}
