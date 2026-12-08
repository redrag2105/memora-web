"use client";

import { useRef, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatVND } from "@/lib/formatters";
import { canRequestPlainCancellation, cancellationNeedsReconciliation, plainCancellationStage, plainProductionLock } from "@/lib/prototype/plain-cancellation";
import { orderReference } from "@/lib/prototype/orders";
import type { PlainOrder, PlainOrderEvent } from "@/lib/prototype/plain-order";

const secondary = "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full border border-ring-primary/20 px-4 py-2 text-center text-sm font-medium hover:border-ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const field = "block w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const stages = { authorized: "Authorized for production", "in-production": "In production", "ready-for-handover": "Ready for handover" };

export function PlainCancellationPanel({ order, save }: { order: PlainOrder; save: (event: PlainOrderEvent) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const submitted = useRef(false);
  const available = canRequestPlainCancellation(order);
  const lock = plainProductionLock(order);
  const current = order.cancellations?.at(-1);
  const decision = current?.decision;
  const approval = decision?.result === "approved" ? decision : undefined;
  const review = !decision && !order.handover ? current : undefined;
  const closed = !!current?.closure;
  const reconcile = cancellationNeedsReconciliation(order);
  if (!available && !current) return null;

  return (
    <section aria-labelledby="plain-cancellation-heading" className="min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7">
      <h2 id="plain-cancellation-heading" ref={heading} tabIndex={-1} className="font-serif text-2xl">Cancellation</h2>
      {current && <div role="status" className="space-y-2 rounded-xl bg-ring-background p-3 text-sm leading-relaxed">
        <p className="font-medium">
          {closed ? "Order cancelled" : approval ? "Cancellation approved" : decision?.result === "declined" ? "Request declined"
            : order.handover ? "Order already handed over" : "Request under review"}
        </p>
        {current.request.reason && <p>Your request · {current.request.reason}</p>}
        {decision?.reason && <p className="text-shop-muted">Manager’s decision · {decision.reason}</p>}
        {review && <p className="text-shop-muted">A Manager will review your request. Your order may continue while you wait for a decision.</p>}
        {approval?.stage === "before-lock" && <p>Your order was cancelled before production was locked. No fee applies.</p>}
        {approval && approval.stage !== "before-lock" && <p className="text-shop-muted">
          {closed ? "Cancellation has been finalized." : "Work and handover have stopped. The atelier is finalizing the cancellation."}
        </p>}
      </div>}
      {approval && approval.stage !== "before-lock" && <dl className="space-y-2 text-sm">
        <div className="flex flex-wrap justify-between gap-x-3"><dt>Payment credit</dt><dd>{formatVND(approval.credit)}</dd></div>
        <div className="flex flex-wrap justify-between gap-x-3"><dt>Deduction from payment credit</dt><dd>{formatVND(approval.deduction)}</dd></div>
        <div className="flex flex-wrap justify-between gap-x-3">
          <dt>{current?.closure?.refund ? "Refund recorded" : "Refund amount"}</dt><dd>{formatVND(approval.refund)}</dd>
        </div>
        {current?.closure?.refund && <div className="text-shop-muted"><dt>Refund reference</dt><dd>{current.closure.refund.reference}</dd></div>}
      </dl>}
      {(order.cancellations?.length ?? 0) > 1 && <details className="text-sm">
        <summary className="cursor-pointer font-medium">Previous cancellation requests</summary>
        <ul className="mt-2 divide-y divide-ring-primary/10">
          {order.cancellations?.slice(0, -1).reverse().map(({ request, decision }) => <li key={request.id} className="space-y-1 py-2">
            <p className="font-medium">{date.format(new Date(request.at))} · Declined</p>
            <p>{request.reason}</p>
            {decision?.reason && <p className="text-shop-muted">{decision.reason}</p>}
          </li>)}
        </ul>
      </details>}
      {available && <Dialog open={open} onOpenChange={(value) => { setOpen(value); setRequestFailed(false); }}>
        <DialogTrigger asChild>
          <button type="button" className={secondary}>{lock ? "Request cancellation" : "Cancel order"}</button>
        </DialogTrigger>
        <DialogContent showCloseButton={false} onCloseAutoFocus={(event) => {
          if (submitted.current) { event.preventDefault(); heading.current?.focus(); submitted.current = false; }
        }} className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-3xl bg-ring-background p-5 text-ring-primary sm:max-w-md sm:p-7 motion-reduce:animate-none">
          <DialogTitle className="font-serif text-2xl">{lock ? "Request cancellation?" : "Cancel this order?"}</DialogTitle>
          <DialogDescription className="leading-relaxed text-shop-muted">
            {lock ? "A Manager will review your request and any amount to deduct from payments you have made. No additional payment is due for cancellation."
              : "Your order can be cancelled for free before the production lock."}
          </DialogDescription>
          <form className="space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            if (lock && !reason) { setRequestFailed(true); return; }
            submitted.current = true;
            if (await save({ type: "request-cancellation", id: orderReference("CANCEL-"), lockQuoteId: lock?.quoteId, reason })) setOpen(false);
            else { submitted.current = false; setRequestFailed(true); }
          }}>
            {lock && <label className="block space-y-1">Reason
              <textarea className={field} name="reason" required maxLength={1000} rows={3} />
            </label>}
            {requestFailed && <p role="alert" className="text-red-800">Check your order’s latest status and provide a reason if required.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose asChild><button type="button" className={secondary}>Keep order</button></DialogClose>
              <button type="submit" className={`${secondary} border-red-800 bg-red-800 text-white hover:bg-red-900`}>
                {lock ? "Send request" : "Confirm cancellation"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>}
      {process.env.NODE_ENV === "development" && review && <details className="space-y-3 rounded-xl border border-ring-primary/10 p-3 text-sm">
        <summary className="cursor-pointer font-medium">Local cancellation review</summary>
        <p className="text-shop-muted">Current stage · {stages[plainCancellationStage(order)]}</p>
        {reconcile && <p className="text-shop-muted">Finance must reconcile cash or paid rebooking charges before approval.</p>}
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const reason = String(data.get("decisionReason") ?? "");
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          if (submitter?.getAttribute("value") === "declined") {
            save({ type: "review-cancellation", requestId: review.request.id, decision: "declined", reason });
          } else {
            const stageFee = data.get("stageFee");
            const terms = order.payment && typeof stageFee === "string" && stageFee.trim()
              ? { stageFee: Number(stageFee), paymentReference: order.payment.reference } : undefined;
            save({ type: "review-cancellation", requestId: review.request.id, decision: "approved", reason, terms,
              stage: plainCancellationStage(order), appointmentId: order.appointment?.id });
          }
        }}>
          <label className="block space-y-1">Decision reason
            <textarea className={field} name="decisionReason" required maxLength={1000} rows={2} />
          </label>
          {order.payment && !reconcile && <label className="block space-y-1">Sample stage fee (VND)
            <input className={`${field} min-h-11`} type="number" name="stageFee" min={0} step={1} required />
          </label>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" value="approved" disabled={reconcile} className={secondary}>Approve request</button>
            <button type="submit" value="declined" formNoValidate className={secondary}>Decline request</button>
          </div>
        </form>
      </details>}
      {process.env.NODE_ENV === "development" && current && approval && !closed && <details className="space-y-3 rounded-xl border border-ring-primary/10 p-3 text-sm">
        <summary className="cursor-pointer font-medium">Local cancellation settlement</summary>
        <p className="text-shop-muted">Record sample settlement evidence after handling inventory and any refund.</p>
        <button type="button" className={secondary} onClick={() => save({
          type: "close-cancellation", requestId: current.request.id, evidence: orderReference("CLOSURE-"),
          refund: approval.refund > 0 ? { amount: approval.refund, reference: orderReference("REFUND-") } : undefined,
        })}>Record sample closure</button>
      </details>}
    </section>
  );
}
