"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, MapPin } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { formatVND } from "@/lib/formatters";
import { loadPrototypeOrderById, orderReference as reference, updatePlainPrototypeOrder, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { canUseReceivingQr, hasConfirmedReceivingDate, vietnamOrderDay, type PlainOrder, type PlainOrderEvent } from "@/lib/prototype/plain-order";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { ReceivingDatePanel, useReceivingClock } from "./receiving-date-panel";
import { OrderCarePanel, QuoteBenefitPreview } from "./order-care-panel";
import { OrderChangePanel } from "./order-change-panel";
import { PlainCancellationPanel } from "./plain-cancellation-panel";
import { CertifiedGemstonesPanel } from "./certified-gemstones-panel";
import { AfterSalesPanel } from "./after-sales-panel";
import type { RingBenefitSelections } from "@/lib/prototype/order-benefits";
import { approvedOrderChangeId, orderChangeBenefits, pendingOrderChange } from "@/lib/prototype/pre-lock-change";
import { selectedCareTotal } from "@/lib/prototype/ring-benefit-options";

const panel = "min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7";
const button = cn(tw.btnPrimary, "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center px-5 py-2.5 text-center disabled:cursor-not-allowed disabled:opacity-50");

export function PlainOrderDetail({ record, plain, onChange }: {
  record: PrototypeOrderRecord;
  plain: PlainOrder;
  onChange: (record: PrototypeOrderRecord) => void;
}) {
  const [error, setError] = useState<string>();
  const [sampleBenefits, setSampleBenefits] = useState<RingBenefitSelections>({});
  const { quote, confirmation, productionLock, productionStartedAt, readyAt, payment, appointment, handover } = plain;
  const pending = pendingOrderChange(plain);
  const cancellationApproved = plain.cancellations?.at(-1)?.decision?.result === "approved";
  const benefits = orderChangeBenefits(record);
  const fixedBenefits = plain.changeReview?.benefits ?? record.provisionalQuote?.benefits;
  const quoteVersion = (plain.pastQuotes?.length ?? 0) + 1;
  const at = useReceivingClock(appointment, readyAt, payment?.at, record.certifiedReservation?.expiresAt);
  const today = vietnamOrderDay(at);
  const pickup = plain.fulfillment.method === "PICKUP";
  const bookedToday = appointment?.date === today;
  const title = handover ? "Order complete"
    : record.status === "cancelled" ? "Order cancelled"
    : cancellationApproved ? "Cancellation in progress"
    : record.status === "cancellation-review" ? "Cancellation under review"
    : hasConfirmedReceivingDate(appointment, payment?.at, at) ? "Your date is booked"
    : readyAt ? "Your rings are ready" : productionStartedAt ? "In production"
    : productionLock ? "Ready for production" : pending ? "Order change under review"
    : confirmation ? "Awaiting production" : quote ? "Review your final quote" : "Order received";

  async function save(event: PlainOrderEvent) {
    setError(undefined);
    try {
      onChange(await updatePlainPrototypeOrder(record.id, event));
      return true;
    } catch (problem) {
      const current = loadPrototypeOrderById(record.id);
      if (current?.plain) onChange(current);
      setError(problem instanceof Error ? problem.message : "This step could not be saved. Please try again.");
      return false;
    }
  }

  function settle(method: "PAYOS" | "CASH") {
    if (quote) save({ type: "settle-final", method, quoteId: quote.id, amount: quote.total, reference: reference(method + "-") });
  }

  const fixtureAction = handover || !quote ? undefined
    : confirmation && !productionStartedAt && !readyAt ? productionLock
      ? { label: "Start sample production", run: () => save({ type: "start-production", quoteId: productionLock.quoteId }) }
      : { label: "Authorize sample production", run: () => save({ type: "authorize-production", quoteId: quote.id }) }
        : productionStartedAt && !readyAt ? { label: "Record sample Final QC pass", run: () => save({ type: "record-final-qc" }) }
        : pickup && bookedToday && !payment ? { label: "Record sample cash receipt", run: () => settle("CASH") }
          : appointment && canUseReceivingQr(plain, payment?.at, at) ? { label: "Record sample handover", run: () => save({
            type: "record-handover", appointmentId: appointment.id, credential: appointment.credential, reference: reference("HANDOVER-"),
            ringItemIds: record.items.map(({ id }) => id),
          }) } : undefined;

  return (
    <main className="min-h-dvh bg-[#f7f1e8] px-4 py-5 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-ring-primary/10 bg-white/70 px-5 py-3">
        <MemoraLogo size="sm" />
        <Link className="text-sm font-medium underline underline-offset-4" href="/order-status">My Orders</Link>
      </header>
      <div className="mx-auto max-w-5xl space-y-6 py-7 sm:py-11">
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-widest text-shop-muted">{record.orderNumber}</p>
          <h1 className="font-serif text-[clamp(2rem,6vw,4rem)] leading-tight">{title}</h1>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
          <section className={panel} aria-labelledby="plain-order-rings">
            <h2 id="plain-order-rings" className="font-serif text-2xl">Your rings</h2>
            <ul className="divide-y divide-ring-primary/10">
              {record.items.map((ring) => (
                <li key={ring.id} className="py-3 first:pt-0">
                  <p className="font-medium">{ring.name}</p>
                  <p className="mt-1 text-sm text-shop-muted">Size {ring.size} · {ring.material} · {ring.gemstone}</p>
                  <p className="mt-1 text-sm text-shop-muted">{ring.personalization}</p>
                </li>
              ))}
            </ul>
            <div className="flex items-start gap-2 rounded-xl bg-ring-background p-3 text-sm">
              <MapPin aria-hidden size={17} className="mt-0.5 shrink-0" />
              <div><p className="font-medium">{pickup ? "Store pickup" : "Home delivery"}</p>
                {plain.fulfillment.method === "DELIVERY" && <p className="mt-1 text-shop-muted">{plain.fulfillment.address}</p>}
              </div>
            </div>
          </section>
          <div className="min-w-0 space-y-4">
            <section className={panel} aria-labelledby="plain-order-quote">
              <h2 id="plain-order-quote" className="font-serif text-2xl">
                {quote ? `${cancellationApproved ? "Quote on record" : "Final quote"} · Version ${quoteVersion}`
                  : cancellationApproved ? "Original estimate" : "Estimated total"}
              </h2>
              <p className="font-serif text-3xl">{formatVND(quote?.total ?? record.total)}</p>
              {!quote && !cancellationApproved && <p className="text-sm text-shop-muted">The atelier is preparing your final quote. No payment is due at this stage.</p>}
              {quote && !confirmation && !pending && !cancellationApproved && (
                <>
                  <p className="text-sm text-shop-muted">Confirm the rings, receiving method and total. The atelier can then prepare your order.</p>
                  <button type="button" className={button} onClick={() => save({ type: "confirm-quote", quoteId: quote.id })}>Confirm final quote</button>
                </>
              )}
              {confirmation && (
                <p className="flex items-center gap-2 text-sm text-shop-muted"><Check aria-hidden size={16} /> Quote confirmed</p>
              )}
              {confirmation && !readyAt && !pending && !cancellationApproved && <p className="text-sm text-shop-muted">Payment and date selection open after the final quality check.</p>}
            </section>
            <CertifiedGemstonesPanel record={record} at={at} />
            <PlainCancellationPanel order={plain} save={save} />
            {!cancellationApproved && <OrderChangePanel record={record} onChange={onChange} />}
            {readyAt && !cancellationApproved && (
              <section className={panel} aria-labelledby="plain-payment">
                <h2 id="plain-payment" className="font-serif text-2xl">{payment ? "Payment received" : "Final payment"}</h2>
                {payment ? (
                  <>
                    <p className="text-sm">{formatVND(payment.amount)} · {payment.method === "CASH" ? "Cash at Store" : "Online payment"}</p>
                    <p className="text-xs text-shop-muted">Receipt reference · {payment.reference}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-shop-muted">{pickup ? "You can pay online or pay the full amount at the Store when you pick up your order."
                      : "Pay the full amount online to confirm your delivery date."}</p>
                    <button type="button" className={button} onClick={() => settle("PAYOS")}>Simulate online payment</button>
                  </>
                )}
              </section>
            )}
            {!cancellationApproved && <ReceivingDatePanel order={plain} fulfillment={plain.fulfillment} readyAt={readyAt} settledAt={payment?.at} at={at} onSave={save} />}
            <AfterSalesPanel record={record} onChange={onChange} />
            {!cancellationApproved && (quote || benefits) && <OrderCarePanel items={record.items} selected={benefits} handover={handover} at={at}
              activatedPolishing={record.afterSales?.planActivations} />}
            {process.env.NODE_ENV === "development" && !pending && !cancellationApproved && (!quote || fixtureAction) && (
              <details className={panel}>
                <summary className="cursor-pointer text-sm font-medium">Local workflow preview</summary>
                <p className="text-sm text-shop-muted">Advance this order with sample atelier or Store events.</p>
                {!quote && <form key={plain.changeReview?.requests.at(-1)?.id} className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  const subtotal = Number(new FormData(event.currentTarget).get("total"));
                  save({ type: "issue-quote", id: reference("QUOTE-"),
                    total: subtotal + (fixedBenefits ? 0 : selectedCareTotal(sampleBenefits)), benefits: sampleBenefits,
                    approvedChangeId: approvedOrderChangeId(plain) });
                }}>
                  <label className="block space-y-1 text-sm">{fixedBenefits ? "Final quote total (VND)" : "Ring subtotal (VND)"}
                    <input name="total" type="number" min={1} step={1} defaultValue={record.total} required
                      className="block min-h-11 w-full rounded-xl border border-ring-primary/20 bg-white px-3" />
                  </label>
                  {!fixedBenefits && <QuoteBenefitPreview items={record.items} selected={sampleBenefits} onChange={setSampleBenefits} />}
                  <button type="submit" className={button}>Issue sample final quote</button>
                </form>}
                {fixtureAction && <button type="button" className={button} onClick={fixtureAction.run}>{fixtureAction.label}</button>}
              </details>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
