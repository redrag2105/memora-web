"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { RetryProductionAuthorization } from "@/components/account/retry-production-authorization";
import { accountClient } from "@/lib/account-client";
import {
  accountFinalQuoteDetailSchema, finalQuoteAwaitingConfirmation, finalQuoteAwaitingP2, finalQuoteReceiptSchema, type finalQuoteReviewSchema,
} from "@/lib/account-final-confirmation";
import { quoteGemstoneDetails, type AccountQuoteSummary } from "@/lib/account-order-quote";
import { finalQuoteRejectionInput, finalQuoteRejectionReceipt } from "@/lib/final-quote-rejection";

type QuoteDetail = z.output<typeof accountFinalQuoteDetailSchema>;
type Receipt = z.output<typeof finalQuoteReceiptSchema>;
type QuoteView = { state: "idle" | "loading" } |
  { state: "error"; message: string } | { state: "ready"; detail: QuoteDetail };
type Confirmation = { state: "idle" | "sending" } | { state: "checking"; snapshot: string } |
  { state: "error"; message: string } | { state: "uncertain"; snapshot: string } | { state: "confirmed"; receipt: Receipt };
type Decline = { state: "closed" | "editing" | "sending" } | { state: "check"; message: string };

const unavailable = "Quote details are temporarily unavailable. Please try again.";
const uncertain = "We could not verify whether the quote was confirmed. Check its status before continuing.";
const declineUncertain = "We could not confirm whether the quote was declined. Refresh quote details before trying again.";
const errorSchema = z.object({ error: z.string() });
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const personalizationLabels = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;
class QuoteRequestError extends Error {}

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function QuoteBreakdown({ detail }: { detail: QuoteDetail }) {
  const { quote, lines } = detail;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const totals = [
    { label: "Subtotal", amount: quote.subtotalAmount },
    { label: "Delivery", amount: quote.deliveryAmount },
    ...(quote.adjustmentAmount === 0 ? [] : [{ label: "Adjustment", amount: quote.adjustmentAmount }]),
    { label: "Quote total", amount: quote.totalAmount },
  ];

  return (
    <div className="mt-3 min-w-0 text-sm">
      {lines.length === 0 ? <p className="mt-2">This quote has no itemized charges.</p> : (
        <ul className="mt-3 grid divide-y divide-ring-primary/12 border-y border-ring-primary/12">
          {lines.map((line, index) => (
            <li key={index} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-2">
              <div className="min-w-0 wrap-anywhere">
                {line.ringNumber && <span className="mr-2 font-semibold">Ring {line.ringNumber}</span>}
                {line.maintenancePlan ? label(line.maintenancePlan.planCode) : line.gemstone?.optionName || line.description?.trim() || label(line.componentType)}
                {line.gemstone && <span className="block text-ring-primary/75">{quoteGemstoneDetails(line.gemstone)}</span>}
                <span className="block text-ring-primary/75">{line.quantity} × {money.format(line.unitAmount)}</span>
                {line.maintenancePlan && (
                  <dl className="mt-2 grid gap-1 text-ring-primary/80">
                    <div><dt className="inline font-medium">Policy version </dt><dd className="inline">{line.maintenancePlan.policyVersion}</dd></div>
                    {line.maintenancePlan.coveredServices.length > 0 && <div><dt className="inline font-medium">Covered services </dt>
                      <dd className="inline">{line.maintenancePlan.coveredServices.map(label).join(", ")}</dd></div>}
                    {line.maintenancePlan.excludedServices.length > 0 && <div><dt className="inline font-medium">Excluded services </dt>
                      <dd className="inline">{line.maintenancePlan.excludedServices.map(label).join(", ")}</dd></div>}
                    {line.maintenancePlan.maxCompletedBenefits > 0 && <div><dt className="inline font-medium">Maximum completed benefits </dt>
                      <dd className="inline">{line.maintenancePlan.maxCompletedBenefits}</dd></div>}
                    {line.maintenancePlan.periodMonths > 0 && <div><dt className="inline font-medium">Benefit period </dt>
                      <dd className="inline">{line.maintenancePlan.periodMonths} months</dd></div>}
                  </dl>
                )}
              </div>
              <span className="font-medium">{money.format(line.lineAmount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {totals.map((total) => (
          <div key={total.label} className="min-w-0 wrap-anywhere">
            <dt className={total.label === "Quote total" ? "font-semibold" : "font-medium"}>{total.label}</dt>
            <dd>{money.format(total.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ReviewConfiguration({ review }: { review: z.output<typeof finalQuoteReviewSchema> }) {
  return (
    <div className="grid gap-3">
      <ul className="grid gap-2 sm:grid-cols-2">
        {review.rings.map((ring) => (
          <li key={ring.itemNo} className="min-w-0 wrap-anywhere">
            <p className="font-medium">Ring {ring.itemNo} · {ring.templateName}</p>
            <p>{ring.materialName} · Size {ring.targetSize} · Version {ring.versionNo}</p>
            {ring.personalizationPackage && <p>{personalizationLabels[ring.personalizationPackage]}</p>}
            {ring.memoryEnabled && <p>Memory enabled</p>}
            {ring.gemstones && <ul className="mt-1 grid gap-1">
              {ring.gemstones.map(({ slotNumber, name }) => <li key={slotNumber}>Slot {slotNumber} · {name}</li>)}
            </ul>}
          </li>
        ))}
      </ul>
      <p>{review.fulfillment.mode === "PICKUP" ? "Store pickup" : `Deliver to ${review.fulfillment.address.join(", ")}`}</p>
    </div>
  );
}

export function AccountOrderQuote({ orderId, quote, buttonClass, onConfirmed }: {
  orderId: string; quote: AccountQuoteSummary; buttonClass: string; onConfirmed: () => void;
}) {
  const [view, setView] = useState<QuoteView>({ state: "idle" });
  const [confirmation, setConfirmation] = useState<Confirmation>({ state: "idle" });
  const [acknowledged, setAcknowledged] = useState(false);
  const [decline, setDecline] = useState<Decline>({ state: "closed" });
  const [reason, setReason] = useState("");
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);
  useEffect(() => {
    if (decline.state === "editing") reasonField.current?.focus();
  }, [decline.state]);

  async function fetchQuote(signal: AbortSignal) {
    const query = new URLSearchParams({ order: orderId, quote: quote.id, quoteVersion: String(quote.versionNo) });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    let response = await request();
    if (response.status === 401 && (await accountClient.session()).state === "signed-in") {
      signal.throwIfAborted();
      response = await request();
    }
    const payload: unknown = await response.json();
    signal.throwIfAborted();
    if (!response.ok) throw new QuoteRequestError(errorSchema.safeParse(payload).data?.error ?? unavailable);
    const detail = accountFinalQuoteDetailSchema.parse(payload);
    if (detail.quote.id !== quote.id || detail.quote.versionNo !== quote.versionNo) throw new Error(unavailable);
    return detail;
  }

  function markConfirmed(receipt: Receipt) {
    setConfirmation({ state: "confirmed", receipt });
    onConfirmed();
  }

  async function readQuote(expectedSnapshot?: string) {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setAcknowledged(false);
    if (expectedSnapshot) setConfirmation({ state: "checking", snapshot: expectedSnapshot });
    else {
      setDecline({ state: "closed" });
      setReason("");
      setView({ state: "loading" });
    }
    try {
      const detail = await fetchQuote(signal);
      setView({ state: "ready", detail });
      if (!expectedSnapshot) setConfirmation({ state: "idle" });
      else if (detail.confirmation?.snapshot === expectedSnapshot && detail.confirmation.orderId === orderId && detail.confirmation.quoteId === quote.id) {
        markConfirmed(detail.confirmation);
      } else setConfirmation({ state: "uncertain", snapshot: expectedSnapshot });
    } catch (error) {
      if (signal.aborted) return;
      if (expectedSnapshot) setConfirmation({ state: "uncertain", snapshot: expectedSnapshot });
      else setView({ state: "error", message: error instanceof QuoteRequestError ? error.message : unavailable });
    } finally {
      activeRequest.current = null;
    }
  }

  async function confirmQuote(snapshot: string) {
    if (activeRequest.current || !acknowledged || confirmation.state !== "idle" || decline.state !== "closed") return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setConfirmation({ state: "sending" });
    setAcknowledged(false);
    try {
      const response = await fetch("/api/account/orders", {
        method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, quoteId: quote.id, quoteVersion: quote.versionNo, snapshot, acknowledged: true }),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok && [400, 401, 403, 404, 409].includes(response.status)) {
        setConfirmation({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      if (!response.ok) throw new Error(uncertain);
      const receipt = finalQuoteReceiptSchema.parse(payload);
      if (receipt.orderId !== orderId || receipt.quoteId !== quote.id) throw new Error(uncertain);
      markConfirmed(receipt);
    } catch {
      if (!signal.aborted) setConfirmation({ state: "uncertain", snapshot });
    } finally {
      activeRequest.current = null;
    }
  }

  async function declineQuote(snapshot: string) {
    if (activeRequest.current || decline.state !== "editing" || confirmation.state !== "idle") return;
    const input = finalQuoteRejectionInput.safeParse({ orderId, quoteId: quote.id, quoteVersion: quote.versionNo, snapshot, reason });
    if (!input.success) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setDecline({ state: "sending" });
    try {
      const response = await fetch("/api/account/orders/quote-rejection", {
        method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setDecline({ state: "check", message: errorSchema.safeParse(payload).data?.error ?? declineUncertain });
        return;
      }
      const { orderId: savedOrder, quoteId: savedQuote, ...rejection } = finalQuoteRejectionReceipt.parse(payload);
      if (savedOrder !== orderId || savedQuote !== quote.id || rejection.reason !== input.data.reason) throw new Error(declineUncertain);
      setView((current) => current.state !== "ready" ? current : { state: "ready", detail: {
        quote: { ...current.detail.quote, status: "REJECTED" }, lines: current.detail.lines, rejection,
      } });
      setReason("");
      setDecline({ state: "closed" });
      onConfirmed();
    } catch {
      if (!signal.aborted) setDecline({ state: "check", message: declineUncertain });
    } finally {
      activeRequest.current = null;
    }
  }

  const recordedAt = quote.issuedAt ?? quote.createdAt;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const actionLabel = view.state === "ready" ? "Refresh quote details" : "View quote details";
  const detail = view.state === "ready" ? view.detail : undefined;
  const review = detail?.review;
  const receipt = confirmation.state === "confirmed" ? confirmation.receipt : detail?.confirmation;
  const authorizationSnapshot = detail?.confirmation?.snapshot ?? review?.snapshot;
  const status = receipt ? "ACCEPTED" : detail?.quote.status ?? quote.status;
  const requiresStatusCheck = confirmation.state === "uncertain" || confirmation.state === "checking";
  const waiting = confirmation.state === "sending" || confirmation.state === "checking" || decline.state === "sending";
  const rejectionReview = confirmation.state === "idle" && detail?.rejectionReview;
  return (
    <div className="min-w-0 wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-medium">{label(quote.quoteType)} quote {quote.quoteNo} · Version {quote.versionNo}</p>
          <p className="mt-1 text-ring-primary/75">{money.format(quote.totalAmount)} · {label(status)}</p>
          <p className="mt-1 text-ring-primary/75">
            {quote.issuedAt ? "Issued" : "Created"} <time dateTime={recordedAt}>{formatTime.format(new Date(recordedAt))}</time> (Vietnam time)
          </p>
        </div>
        <button type="button" className={`${buttonClass} disabled:cursor-default disabled:opacity-60`}
          disabled={view.state === "loading" || waiting || requiresStatusCheck} onClick={() => void readQuote()}
          aria-label={`${actionLabel} for ${quote.quoteNo}, version ${quote.versionNo}`}>
          {actionLabel}
        </button>
      </div>
      <div aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p className="mt-2 text-sm" role="status">Loading quote details…</p>}
        {view.state === "error" && <p className="mt-2 text-sm text-red-800" role="alert">{view.message}</p>}
        {detail && <QuoteBreakdown detail={detail} />}
      </div>
      {review && !receipt && !requiresStatusCheck && confirmation.state !== "error" && decline.state === "closed" && (
        <div className="mt-4 grid gap-3 border-t border-ring-primary/12 pt-4 text-sm">
          <ReviewConfiguration review={review} />
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1 shrink-0 accent-ring-primary" checked={acknowledged} disabled={waiting}
              onChange={(event) => setAcknowledged(event.target.checked)} />
            I approve this final quote and ring configuration
          </label>
          <button type="button" className={`${buttonClass} justify-self-start disabled:cursor-default disabled:opacity-60`}
            disabled={!acknowledged || waiting} onClick={() => void confirmQuote(review.snapshot)}>
            Confirm final quote
          </button>
        </div>
      )}
      {rejectionReview && decline.state === "closed" && (
        <button type="button" className={`${buttonClass} mt-3`} onClick={() => {
          setAcknowledged(false);
          setDecline({ state: "editing" });
        }}>Decline final quote</button>
      )}
      {rejectionReview && (decline.state === "editing" || decline.state === "sending") && (
        <form className="mt-4 grid min-w-0 gap-3 border-t border-ring-primary/12 pt-4 text-sm" aria-busy={waiting}
          onSubmit={(event) => {
            event.preventDefault();
            void declineQuote(rejectionReview);
          }}>
          <p>The order stays open so the atelier can review your feedback.</p>
          <label className="grid min-w-0 gap-1 font-medium">
            Reason for declining
            <textarea ref={reasonField} required maxLength={1000} rows={3} value={reason} disabled={waiting}
              onChange={(event) => setReason(event.target.value)}
              className="w-full min-w-0 rounded-xl border border-ring-primary/30 bg-transparent px-3 py-2" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={`${buttonClass} disabled:opacity-60`} type="submit" disabled={waiting || !reason.trim()}>
              {waiting ? "Declining…" : "Confirm decline"}
            </button>
            <button className={buttonClass} type="button" disabled={waiting} onClick={() => {
              setReason("");
              setDecline({ state: "closed" });
            }}>Back to quote</button>
          </div>
        </form>
      )}
      {decline.state === "check" && <p role="alert" className="mt-3 text-sm text-red-800">{decline.message}</p>}
      {detail?.rejection && (
        <div className="mt-3 space-y-1 text-sm" role="status">
          <p className="font-semibold">Final quote declined</p>
          <time dateTime={detail.rejection.rejectedAt}>{formatTime.format(new Date(detail.rejection.rejectedAt))} (Vietnam time)</time>
          <p className="whitespace-pre-wrap wrap-anywhere">{detail.rejection.reason}</p>
        </div>
      )}
      {confirmation.state === "sending" && <p role="status" className="mt-3 text-sm">Confirming final quote…</p>}
      {confirmation.state === "error" && <p role="alert" className="mt-3 text-sm text-red-800">{confirmation.message}</p>}
      {requiresStatusCheck && (
        <div className="mt-3 grid justify-items-start gap-2 text-sm">
          <p role="status">{waiting ? "Checking confirmation status…" : uncertain}</p>
          <button type="button" className={`${buttonClass} disabled:opacity-60`} disabled={waiting}
            onClick={() => void readQuote(confirmation.snapshot)}>Check confirmation status</button>
        </div>
      )}
      {receipt && !requiresStatusCheck && (
        <p className="mt-3 text-sm" role="status">
          <span className="block font-semibold">Final quote confirmed.</span>
          {receipt.orderStatus === finalQuoteAwaitingP2 ? "Check Next payment for the amount due before production."
            : receipt.orderStatus === finalQuoteAwaitingConfirmation ? "Production authorization is pending." : label(receipt.orderStatus)}
        </p>
      )}
      {receipt?.orderStatus === finalQuoteAwaitingConfirmation && authorizationSnapshot && !requiresStatusCheck && (
        <RetryProductionAuthorization key={receipt.confirmationId} scope="account" receipt={receipt} quoteVersion={quote.versionNo}
          snapshot={authorizationSnapshot} buttonClass={buttonClass} onAuthorized={markConfirmed} onCheckStatus={() => void readQuote()} />
      )}
    </div>
  );
}
