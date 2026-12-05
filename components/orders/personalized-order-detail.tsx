"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { formatVND } from "@/lib/formatters";
import { loadPrototypeOrderById, orderReference, updatePersonalizedPrototypeOrder, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { canDesignRing } from "@/lib/prototype/personalization-flow";
import {
  currentRingVersions, finalPaymentDue, readyForFinalQuote, secondPaymentDue, totalPersonalizedPaid,
  type PersonalizedOrder, type PersonalizedOrderEvent,
} from "@/lib/prototype/personalized-order";
import { canUseReceivingQr, hasConfirmedReceivingDate, type OrderReceivingEvent, type PlainFulfillment } from "@/lib/prototype/plain-order";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { OrderPaymentDocuments } from "./order-payment-documents";
import { ReceivingDatePanel, useReceivingClock } from "./receiving-date-panel";
import { OrderCarePanel, QuoteBenefitPreview } from "./order-care-panel";
import { OrderChangePanel } from "./order-change-panel";
import { CertifiedGemstonesPanel } from "./certified-gemstones-panel";
import { AfterSalesPanel } from "./after-sales-panel";
import type { RingBenefitSelections } from "@/lib/prototype/order-benefits";
import { approvedOrderChangeId, orderChangeBenefits, pendingOrderChange } from "@/lib/prototype/pre-lock-change";
import { selectedCareTotal } from "@/lib/prototype/ring-benefit-options";

const panel = "min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7";
const action = cn(tw.btnPrimary, "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-center disabled:cursor-not-allowed disabled:opacity-50");
const secondary = "inline-flex min-h-10 max-w-full cursor-pointer items-center justify-center rounded-full border border-ring-primary/15 px-4 py-2 text-center text-sm hover:border-ring-accent";
const field = "block w-full min-w-0 rounded-xl border border-ring-primary/15 bg-white px-3 py-2 text-sm";

const ringState = { draft: "Personalization in progress", submitted: "Awaiting review", approved: "Design approved",
  "review-not-required": "Configuration complete", superseded: "Previous version" };
type OrderEvent = PersonalizedOrderEvent | OrderReceivingEvent;

export function PersonalizedOrderDetail({ record, order, onChange }: {
  record: PrototypeOrderRecord;
  order: PersonalizedOrder;
  onChange: (order: PrototypeOrderRecord) => void;
}) {
  const [error, setError] = useState<string>();
  const [receiving, setReceiving] = useState<PlainFulfillment>({ method: "PICKUP" });
  const { quote, confirmation, fulfillment, productionLock, productionStartedAt, readyAt, invoice, appointment, handover } = order;
  const pending = pendingOrderChange(order);
  const benefits = orderChangeBenefits(record);
  const at = useReceivingClock(appointment, readyAt, invoice?.issuedAt, record.certifiedReservation?.expiresAt);
  const receivingMethod = quote?.fulfillment ?? fulfillment;
  const due = secondPaymentDue(order);
  const remaining = finalPaymentDue(order);
  const credit = totalPersonalizedPaid(order);
  const lastAttempt = quote && order.payments.findLast((attempt) => attempt.quoteVersion === quote.version);
  const finalAttempt = order.finalPaymentAttempts?.at(-1);
  const title = handover ? "Order complete" : readyAt ? invoice && hasConfirmedReceivingDate(appointment, invoice.issuedAt, at) ? "Your date is booked" : "Your rings are ready"
    : productionStartedAt ? "In production" : productionLock ? "Ready for production" : pending ? "Order change under review"
    : quote && !confirmation ? "Review your final quote" : confirmation && due ? "Second payment due"
      : confirmation ? "Awaiting production" : record.status === "design-changes" ? "Design changes requested"
        : readyForFinalQuote(order) ? "Awaiting final quote" : record.status === "waiting-acceptance" ? "Design review" : "Your deposit is confirmed";

  const save = async (event: OrderEvent) => {
    setError(undefined);
    try {
      onChange(await updatePersonalizedPrototypeOrder(record.id, event));
      return true;
    } catch (problem) {
      const fresh = loadPrototypeOrderById(record.id);
      if (fresh?.personalized) onChange(fresh);
      setError(problem instanceof Error ? problem.message : "This step couldn’t be saved. Try again.");
      return false;
    }
  };

  const payment = (outcome: "succeeded" | "failed") => {
    if (!quote) return;
    if (readyAt && remaining) {
      save({ type: "record-p3", id: orderReference("P3-"), quoteVersion: quote.version, amount: remaining, outcome, method: "PAYOS" });
    } else if (!readyAt && due) {
      save({ type: "record-p2", id: orderReference("P2-"), quoteVersion: quote.version, amount: due, outcome });
    }
  };

  return (
    <main className="min-h-dvh bg-[#f7f1e8] px-4 py-5 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-ring-primary/10 bg-white/70 px-5 py-3">
        <MemoraLogo size="sm" />
        <Link className="text-sm font-medium underline underline-offset-4" href="/order-status">My Orders</Link>
      </header>
      <div className="mx-auto max-w-5xl space-y-6 py-7 sm:py-11">
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-widest text-shop-muted wrap-anywhere">{record.orderNumber}</p>
          <h1 className="font-serif text-[clamp(2rem,6vw,4rem)] leading-tight">{title}</h1>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
          <section className={panel} aria-labelledby="personalized-order-rings">
            <h2 id="personalized-order-rings" className="font-serif text-2xl">Your rings</h2>
            <ul className="divide-y divide-ring-primary/10">
              {record.items.map((item, index) => {
                const ring = order.rings.find(({ id }) => id === item.id);
                if (!ring) return null;
                const feedback = ring.current.state === "draft" ? ring.previous.at(-1)?.review?.reason : undefined;
                const qc = order.qualityChecks?.findLast((check) => check.ringId === item.id && check.version === ring.current.version);
                return (
                  <li key={item.id} className="space-y-2 py-3 first:pt-0">
                    <p className="font-medium">Ring {index + 1} · {item.name}</p>
                    <p className="text-sm text-shop-muted">Size {item.size} · {item.material} · {item.gemstone}</p>
                    <p className="text-sm text-shop-muted">{item.personalization} · Design v{ring.current.version}</p>
                    <p className="text-sm font-medium">{feedback ? "Revision requested" : ringState[ring.current.state]}</p>
                    {qc && <p className={qc.result === "pass" ? "text-sm text-emerald-800" : "text-sm text-shop-muted"}>
                      {qc.result === "pass" ? "Final inspection passed" : "Atelier follow-up in progress"}
                    </p>}
                    {feedback && <p className="rounded-xl bg-ring-background p-3 text-sm leading-relaxed">{feedback}</p>}
                    {canDesignRing(record, item) && (
                      <Link className={action} href={`/orders/${encodeURIComponent(record.id)}/personalize?ring=${encodeURIComponent(item.id)}`}>
                        {feedback ? "Revise" : "Design"} Ring {index + 1} <ArrowRight size={14} aria-hidden className="shrink-0" />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            {!pending && record.sources.some(({ status }) => status === "pending") && (
              <Link className="inline-block text-sm font-medium underline underline-offset-4" href={`/order-status?order=${encodeURIComponent(record.id)}`}>
                Manage personalization sources
              </Link>
            )}
            {receivingMethod ? (
              <div className="flex items-start gap-2 rounded-xl bg-ring-background p-3 text-sm">
                <MapPin aria-hidden size={17} className="mt-0.5 shrink-0" />
                <div className="min-w-0"><p className="font-medium">{receivingMethod.method === "PICKUP" ? "Store pickup" : "Home delivery"}</p>
                  {receivingMethod.method === "DELIVERY" && <p className="mt-1 text-shop-muted">{receivingMethod.address}</p>}</div>
              </div>
            ) : !pending && (
              <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save({ type: "set-fulfillment", fulfillment: receiving }); }}>
                <label className="block space-y-1 text-sm font-medium">Receiving method
                  <select className={field} value={receiving.method} onChange={(event) => setReceiving(event.target.value === "DELIVERY" ? { method: "DELIVERY", address: "" } : { method: "PICKUP" })}>
                    <option value="PICKUP">Store pickup</option><option value="DELIVERY">Home delivery</option>
                  </select>
                </label>
                {receiving.method === "DELIVERY" && <label className="block space-y-1 text-sm font-medium">Delivery address
                  <textarea className={field} value={receiving.address} required maxLength={300} autoComplete="street-address"
                    onChange={(event) => setReceiving({ method: "DELIVERY", address: event.target.value })} />
                </label>}
                <button className={secondary} type="submit">Save receiving method</button>
              </form>
            )}
          </section>
          <div className="min-w-0 space-y-4">
            <section className={panel} aria-labelledby="personalized-order-quote">
              <h2 id="personalized-order-quote" className="font-serif text-2xl">{quote ? `Final quote · Version ${quote.version}` : "Estimated total"}</h2>
              <p className="font-serif text-3xl">{formatVND(quote?.total ?? order.estimate)}</p>
              <dl className="space-y-2 border-y border-ring-primary/10 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-shop-muted">Payment received</dt><dd>{formatVND(credit)}</dd></div>
                {quote && !readyAt && !pending && <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-shop-muted">Remaining second installment</dt><dd>{formatVND(due ?? 0)}</dd></div>}
              </dl>
              {!quote && <p className="text-sm leading-relaxed text-shop-muted">Your final quote is prepared once each personalized ring is approved and your receiving method is set.</p>}
              {quote && !confirmation && !pending && (
                <>
                  <p className="text-sm leading-relaxed text-shop-muted">
                    {quote.version > 1 ? "Your quote was updated. Your earlier payments still count toward this order. " : ""}
                    Confirm this price, the design versions listed here and your receiving method.
                  </p>
                  <button className={action} type="button" onClick={() => save({ type: "confirm-quote", quoteVersion: quote.version })}>
                    Confirm quote v{quote.version}
                  </button>
                </>
              )}
              {confirmation && <p className="text-sm font-medium text-emerald-800">Quote v{confirmation.quoteVersion} confirmed</p>}
            </section>
            <CertifiedGemstonesPanel record={record} at={at} />
            <OrderChangePanel record={record} onChange={onChange} />
            {confirmation && !readyAt && !pending && <section className={panel} aria-labelledby="personalized-order-payment">
              <h2 id="personalized-order-payment" className="font-serif text-2xl">Second payment</h2>
              {due ? (
                <>
                  <p className="text-sm leading-relaxed text-shop-muted">Pay {formatVND(due)} to bring your total paid to 70% of this final quote.</p>
                  {lastAttempt?.outcome === "failed" && <p role="status" className="text-sm text-red-800">Payment failed. Your previous payments are intact. You can retry.</p>}
                  <button className={action} type="button" onClick={() => payment("succeeded")}>{lastAttempt?.outcome === "failed" ? "Retry second payment" : "Pay second installment"}</button>
                  <p className="text-xs text-shop-muted">Local payment preview. No charge is made.</p>
                </>
              ) : <p className="text-sm leading-relaxed text-shop-muted">Your payments cover the amount due at this stage.</p>}
            </section>}
            {readyAt && (
              <section className={panel} aria-labelledby="personalized-final-payment">
                <h2 id="personalized-final-payment" className="font-serif text-2xl">{invoice ? "Paid in full" : "Final payment"}</h2>
                {invoice ? <p className="text-sm text-shop-muted">Your final invoice is available in Payment documents.</p> : (
                  <>
                    <p className="text-sm leading-relaxed text-shop-muted">All rings passed final inspection. Pay the remaining {formatVND(remaining ?? 0)} online through PayOS.</p>
                    {receivingMethod?.method === "DELIVERY" && <p className="text-sm text-shop-muted">You can hold a delivery date while you arrange payment.</p>}
                    {finalAttempt?.outcome === "failed" && <p role="status" className="text-sm text-red-800">Final payment failed. You can try again.</p>}
                    <button className={action} type="button" onClick={() => payment("succeeded")}>
                      {finalAttempt?.outcome === "failed" ? "Retry final payment" : "Pay remaining balance"}
                    </button>
                    <p className="text-xs text-shop-muted">Local payment preview. No charge is made.</p>
                  </>
                )}
              </section>
            )}
            {receivingMethod && <ReceivingDatePanel order={order} fulfillment={receivingMethod} readyAt={readyAt} settledAt={invoice?.issuedAt} at={at} onSave={save} />}
            <OrderPaymentDocuments record={record} order={order} />
            <AfterSalesPanel record={record} onChange={onChange} />
            {(quote || benefits) && <OrderCarePanel items={record.items} selected={benefits} handover={handover} at={at}
              activatedPolishing={record.afterSales?.planActivations} />}
            {process.env.NODE_ENV === "development" && !handover && !pending && (
              <WorkflowPreview key={`${quote?.version ?? 0}-${order.changeReview?.requests.at(-1)?.id ?? ""}`}
                record={record} order={order} at={at} save={save} failPayment={() => payment("failed")} />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function WorkflowPreview({ record, order, at, save, failPayment }: {
  record: PrototypeOrderRecord;
  order: PersonalizedOrder;
  at: string;
  save: (event: OrderEvent) => void;
  failPayment: () => void;
}) {
  const fixedBenefits = order.changeReview?.benefits ?? record.provisionalQuote?.benefits;
  const previousCare = fixedBenefits ? 0
    : Object.values(order.quote?.benefits ?? {}).reduce((sum, ring) => sum + (ring.maintenancePrice ?? 0), 0);
  const [quoteTotal, setQuoteTotal] = useState(String((order.quote?.total ?? order.estimate) - previousCare));
  const [sampleBenefits, setSampleBenefits] = useState<RingBenefitSelections>(order.quote?.benefits ?? {});
  const { quote, confirmation, productionLock, productionStartedAt, readyAt, invoice, appointment } = order;
  return (
    <details className={panel}>
      <summary className="cursor-pointer text-sm font-medium">Local atelier and payment preview</summary>
      {order.rings.map((ring) => {
        if (ring.current.state !== "submitted") return null;
        const number = record.items.findIndex(({ id }) => id === ring.id) + 1;
        const binding = { type: "review-design", ringId: ring.id, version: ring.current.version } as const;
        return <div key={ring.id} className="space-y-2">
          <p className="text-sm font-medium">Ring {number} · Design v{ring.current.version}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => save({ ...binding, decision: "approved" })}>Approve Ring {number}</button>
            <button type="button" className={secondary} onClick={() => save({ ...binding, decision: "changes-requested",
              reason: ring.package === "soundwave" ? "Choose a clearer three-second segment for engraving." : "Adjust the fingerprint placement within the engraving area.",
            })}>Request changes for Ring {number}</button>
          </div>
        </div>;
      })}
      {!productionLock && order.fulfillment && readyForFinalQuote(order) && (
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          save({ type: "issue-quote", total: Number(quoteTotal) + (fixedBenefits ? 0 : selectedCareTotal(sampleBenefits)),
            previousVersion: order.lastQuoteVersion, approvedChangeId: approvedOrderChangeId(order),
            ringVersions: currentRingVersions(order), benefits: sampleBenefits });
        }}>
          <label className="block space-y-1 text-sm">{fixedBenefits ? "Final quote total (VND)" : "Ring subtotal (VND)"}
            <input type="number" className={field} min={1} step={1} value={quoteTotal} required onChange={(event) => setQuoteTotal(event.target.value)} />
          </label>
          {!fixedBenefits && <QuoteBenefitPreview items={record.items} selected={sampleBenefits} onChange={setSampleBenefits} />}
          <button type="submit" className={secondary}>{quote ? "Issue revised sample quote" : "Issue sample final quote"}</button>
        </form>
      )}
      {quote && confirmation && !productionLock && (secondPaymentDue(order)
        ? <button type="button" className={secondary} onClick={failPayment}>Simulate failed second payment</button>
        : <button type="button" className={secondary} onClick={() => save({ type: "authorize-production", quoteVersion: quote.version })}>Authorize sample production</button>)}
      {productionLock && !order.productionStartedAt && (
        <button type="button" className={secondary} onClick={() => save({ type: "start-production", quoteVersion: productionLock.quoteVersion })}>Start sample production</button>
      )}
      {productionStartedAt && !readyAt && order.rings.map((ring, index) => {
        const qc = order.qualityChecks?.findLast((check) => check.ringId === ring.id);
        return <div key={ring.id} className="space-y-2">
          <p className="text-sm font-medium">Final QC · Ring {index + 1}{qc ? ` · ${qc.result === "pass" ? "Pass" : "Follow-up needed"}` : ""}</p>
          <div className="flex flex-wrap gap-2">
            {(["pass", "fail"] as const).map((result) => <button key={result} type="button" className={secondary}
              onClick={() => save({ type: "record-final-qc", result, ringId: ring.id, version: ring.current.version, reference: orderReference("QC-") })}>
              {result === "pass" ? "Pass" : "Fail"} Final QC for Ring {index + 1}
            </button>)}
          </div>
        </div>;
      })}
      {readyAt && !invoice && <button type="button" className={secondary} onClick={failPayment}>Simulate failed final payment</button>}
      {invoice && appointment && productionLock && canUseReceivingQr(order, invoice.issuedAt, at) && (
        <button type="button" className={secondary} onClick={() => save({ type: "record-handover", appointmentId: appointment.id,
          credential: appointment.credential, reference: orderReference("HANDOVER-"), ringItemIds: Object.keys(productionLock.ringVersions) })}>
          Record sample handover
        </button>
      )}
    </details>
  );
}
