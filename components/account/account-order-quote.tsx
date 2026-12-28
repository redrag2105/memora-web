"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { RetryProductionAuthorization } from "@/components/account/retry-production-authorization";
import { accountClient } from "@/lib/account-client";
import { designPreviewView } from "@/lib/account-design-review";
import {
  accountFinalQuoteDetailSchema, finalQuoteAwaitingConfirmation, finalQuoteAwaitingP1, finalQuoteAwaitingP2, finalQuoteReceiptSchema,
} from "@/lib/account-final-confirmation";
import type { AccountQuoteSummary } from "@/lib/account-order-quote";
import { finalQuoteRejectionInput, finalQuoteRejectionReceipt } from "@/lib/final-quote-rejection";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Skeleton } from "@/components/ui/skeleton";
import { actionClass } from "./orders/order-actions";
import { QuoteBreakdown, ReviewConfiguration } from "./orders/quote-document";
import documentStyles from "./orders/order-folio.module.css";
import { openOrderTask } from "./orders/order-gallery-navigation";
import { studioEngravingReviewHref } from "@/lib/orders/order-return";
import { OrderPayOsPayment } from "./order-pay-os-payment";
import { SavedEngravingPreview } from "@/components/orders/saved-engraving-preview";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { getQuoteAttempt, quoteAttemptKey, setQuoteAttempt } from "./orders/quote-attempt";

type QuoteDetail = z.output<typeof accountFinalQuoteDetailSchema>;
type Receipt = z.output<typeof finalQuoteReceiptSchema>;
type QuoteView = { state: "idle" | "loading" } |
  { state: "error"; message: string } | { state: "ready"; detail: QuoteDetail };
type Confirmation = { state: "idle" | "sending" } | { state: "checking"; snapshot?: string } |
  { state: "error"; message: string } | { state: "uncertain"; snapshot?: string } | { state: "confirmed"; receipt: Receipt };
type Decline = { state: "closed" | "editing" | "sending" } | { state: "check"; message: string };

const unavailable = "Quote details are temporarily unavailable. Please try again.";
const uncertain = "We could not verify whether the quote was confirmed. Check its status before continuing.";
const declineUncertain = "We could not confirm whether the quote was declined. Refresh quote details before trying again.";
const errorSchema = z.object({ error: z.string() });
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
class QuoteRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}


export function AccountOrderQuote({ orderId, quote, buttonClass, onConfirmed, dedicated, onWriting }: {
  orderId: string; quote: AccountQuoteSummary; buttonClass: string; onConfirmed: () => void; dedicated?: boolean;
  onWriting?: (pending: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const attemptKey = quoteAttemptKey("account", orderId, quote);
  const [view, setView] = useState<QuoteView>({ state: dedicated ? "loading" : "idle" });
  const [confirmation, setConfirmation] = useState<Confirmation>({ state: "idle" });
  const [acknowledged, setAcknowledged] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const [decline, setDecline] = useState<Decline>({ state: "closed" });
  const [reason, setReason] = useState("");
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const [stale, setStale] = useState(false);
  const declineTrigger = useRef<HTMLButtonElement>(null);
  const quoteTitle = useRef<HTMLHeadingElement>(null);
  const initialize = useEffectEvent(() => { if (dedicated) void readQuote(); });
  const revalidate = useEffectEvent(() => { if (dedicated && view.state === "ready" && confirmation.state === "idle" &&
    decline.state !== "sending" && decline.state !== "check") void readQuote(undefined, true); });
  useEffect(() => {
    initialize();
    const onFocus = () => revalidate();
    window.addEventListener("focus", onFocus);
    return () => { activeRequest.current?.abort(); activeRequest.current = null; window.removeEventListener("focus", onFocus); };
  }, []);
  useEffect(() => {
    if (decline.state === "editing") reasonField.current?.focus();
  }, [decline.state]);

  async function fetchQuote(signal: AbortSignal) {
    const query = new URLSearchParams({ order: orderId, quote: quote.id, quoteVersion: String(quote.versionNo) });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    let response = await request();
    if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
      signal.throwIfAborted();
      response = await request();
    }
    const payload: unknown = await response.json().catch(() => undefined);
    signal.throwIfAborted();
    if (!response.ok) throw new QuoteRequestError(errorSchema.safeParse(payload).data?.error ?? unavailable, response.status);
    const detail = accountFinalQuoteDetailSchema.parse(payload);
    if (detail.quote.id !== quote.id || detail.quote.versionNo !== quote.versionNo || (detail.confirmation &&
      (detail.confirmation.orderId !== orderId || detail.confirmation.quoteId !== quote.id))) throw new Error(unavailable);
    return detail;
  }

  function markConfirmed(receipt: Receipt) {
    setQuoteAttempt(attemptKey);
    setConfirmation({ state: "confirmed", receipt });
    onConfirmed();
  }

  async function readQuote(expectedSnapshot?: string, background = false) {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    const attempted = getQuoteAttempt(attemptKey) ?? (expectedSnapshot || confirmation.state === "uncertain" ? "confirm" : undefined);
    if (attempted === "confirm") setConfirmation({ state: "checking", snapshot: expectedSnapshot });
    else if (!background) {
      setDecline({ state: "closed" });
      setReason("");
      setView({ state: "loading" });
    }
    try {
      const detail = await fetchQuote(signal);
      const previous = view.state === "ready" ? view.detail : undefined;
      if (previous?.review?.snapshot !== detail.review?.snapshot ||
          previous?.rejectionReview !== detail.rejectionReview || previous?.quote.status !== detail.quote.status) {
        setAcknowledged(false);
        setDecline({ state: "closed" });
        setReason("");
      }
      setStale(false);
      setView({ state: "ready", detail });
      if (attempted === "confirm" && detail.confirmation && (!expectedSnapshot || detail.confirmation.snapshot === expectedSnapshot)) {
        markConfirmed(detail.confirmation);
      } else if (attempted === "confirm" && (detail.review || detail.confirmation)) {
        setConfirmation({ state: "uncertain", snapshot: expectedSnapshot });
      } else if (attempted === "decline" && detail.rejectionReview) {
        setDecline({ state: "check", message: declineUncertain });
      } else {
        setQuoteAttempt(attemptKey);
        setConfirmation({ state: "idle" });
        if (attempted === "decline") setDecline({ state: "closed" });
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof QuoteRequestError && [401, 403, 404, 410].includes(error.status)) {
        setDecline({ state: "closed" });
        setReason("");
        setAcknowledged(false);
        setConfirmation({ state: "idle" });
        setView({ state: "error", message: error.message });
        onConfirmed();
      } else if (attempted === "confirm") setConfirmation({ state: "uncertain", snapshot: expectedSnapshot });
      else if (background) setStale(true);
      else setView({ state: "error", message: error instanceof QuoteRequestError ? error.message : unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  async function confirmQuote(snapshot: string) {
    if (activeRequest.current || stale || writesBlocked || !acknowledged || confirmation.state !== "idle" || decline.state !== "closed") return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setConfirmation({ state: "sending" });
    setQuoteAttempt(attemptKey, "confirm");
    onWriting?.(true);
    setAcknowledged(false);
    try {
      const response = await fetch("/api/account/orders", {
        method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, quoteId: quote.id, quoteVersion: quote.versionNo, snapshot, acknowledged: true }),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok && [400, 401, 403, 404, 409].includes(response.status)) {
        setQuoteAttempt(attemptKey);
        if ([401, 403, 404].includes(response.status)) { setView({ state: "error", message: unavailable }); onConfirmed(); }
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
      onWriting?.(false);
    }
  }

  async function declineQuote(snapshot: string) {
    if (activeRequest.current || stale || writesBlocked || decline.state !== "editing" || confirmation.state !== "idle") return;
    const input = finalQuoteRejectionInput.safeParse({ orderId, quoteId: quote.id, quoteVersion: quote.versionNo, snapshot, reason });
    if (!input.success) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setDecline({ state: "sending" });
    setQuoteAttempt(attemptKey, "decline");
    onWriting?.(true);
    try {
      const response = await fetch("/api/account/orders/quote-rejection", {
        method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) {
        const message = errorSchema.safeParse(payload).data?.error ?? declineUncertain;
        if ([401, 403, 404, 410].includes(response.status)) {
          setView({ state: "error", message });
          setDecline({ state: "closed" });
          setReason("");
          onConfirmed();
        } else setDecline({ state: "check", message });
        return;
      }
      const { orderId: savedOrder, quoteId: savedQuote, ...rejection } = finalQuoteRejectionReceipt.parse(payload);
      if (savedOrder !== orderId || savedQuote !== quote.id || rejection.reason !== input.data.reason) throw new Error(declineUncertain);
      setView((current) => current.state !== "ready" ? current : { state: "ready", detail: {
        quote: { ...current.detail.quote, status: "REJECTED" }, lines: current.detail.lines, rejection,
      } });
      setReason("");
      setDecline({ state: "closed" });
      setQuoteAttempt(attemptKey);
      onConfirmed();
    } catch {
      if (!signal.aborted) setDecline({ state: "check", message: declineUncertain });
    } finally {
      activeRequest.current = null;
      onWriting?.(false);
    }
  }

  const recordedAt = quote.issuedAt ?? quote.createdAt;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const actionLabel = view.state === "loading" ? "Loading quote…" : view.state === "ready" ? "Refresh quote details" :
    view.state === "error" ? "Retry quote" : "View quote details";
  const detail = view.state === "ready" ? view.detail : undefined;
  const review = detail?.review;
  const payToConfirm = detail?.payToConfirm === true;
  const productionPayment = detail?.productionPayment;
  const designs = productionPayment?.rings.flatMap((ring) => {
    const { personalizationPackage } = ring;
    return personalizationPackage === "FINGERPRINT" || personalizationPackage === "SOUNDWAVE" ? [{ ...ring, personalizationPackage }] : [];
  }) ?? [];
  const receipt = confirmation.state === "confirmed" ? confirmation.receipt : detail?.confirmation;
  const authorizationSnapshot = detail?.confirmation?.snapshot ?? review?.snapshot;
  const status = receipt ? "ACCEPTED" : detail?.quote.status ?? quote.status;
  const requiresStatusCheck = confirmation.state === "uncertain" || confirmation.state === "checking";
  const waiting = confirmation.state === "sending" || confirmation.state === "checking" || decline.state === "sending";
  const rejectionReview = confirmation.state === "idle" && !paymentPending && detail?.rejectionReview;
  return (
    <div className="min-w-0 wrap-anywhere">
      <div className={documentStyles.quoteHeader}>
        <div className="min-w-0 text-sm">
          <h2 ref={quoteTitle} tabIndex={-1} className="font-semibold">{label(quote.quoteType)} quote {quote.quoteNo} · Version {quote.versionNo}</h2>
          <p className="mt-1 text-ring-primary/75">{detail ? label(status) : `${money.format(quote.totalAmount)} · ${label(status)}`}</p>
          <p className="mt-1 text-ring-primary/75">
            {quote.issuedAt ? "Issued" : "Created"} <time dateTime={recordedAt}>{formatTime.format(new Date(recordedAt))}</time> (Vietnam time)
          </p>
        </div>
        <button type="button" className={dedicated ? actionClass : buttonClass}
          disabled={view.state === "loading" || waiting || requiresStatusCheck} onClick={() => void readQuote(undefined, view.state === "ready")}
          aria-label={`${actionLabel} for ${quote.quoteNo}, version ${quote.versionNo}`}>
          {actionLabel}
        </button>
      </div>
      <div aria-busy={view.state === "loading"}>
        {stale && <p role="alert" className="text-sm text-customer-error">Refresh this quote before making changes.</p>}
        {view.state === "loading" && <div className="mt-3 grid gap-3 border-y border-customer-border/35 py-4" role="status">
          <span className="sr-only">Loading quote details…</span>
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-8 w-36 justify-self-end" />
        </div>}
        {view.state === "error" && <p className="mt-2 text-sm text-red-800" role="alert">{view.message}</p>}
        {detail && <QuoteBreakdown detail={detail} />}
      </div>
      {payToConfirm && <div className="mt-4 grid gap-4 border-t border-ring-primary/12 pt-4 text-sm">
        {productionPayment ? <>
          <ReviewConfiguration review={productionPayment} />
          <div className="grid gap-3 sm:grid-cols-2">
            {designs.map(({ id, itemNo, currentVersionId, personalizationPackage }) => <QuotedEngraving key={currentVersionId}
              {...{ orderId, itemNo, personalizationPackage }} ringId={id} version={currentVersionId} />)}
          </div>
          <p>Paying P2 confirms the approved design and final quote. The design is locked for changes once the quote is issued.</p>
          {productionPayment.amountDue === 0 ? <p role="status">P2 is already covered by your payments. We’re checking production readiness.</p>
            : productionPayment.canPay ? <OrderPayOsPayment key={quote.id} scope="account" orderId={orderId} finalQuoteId={quote.id}
              due={{ stage: "MILESTONE_P2", amountDue: productionPayment.amountDue, currency: quote.currency }}
              disabled={waiting || decline.state !== "closed" || stale} onPaymentPending={setPaymentPending}
              onOrderUpdated={onConfirmed} onPaymentConfirmed={() => void readQuote(undefined, true)} />
            : <p role="status">P2 is currently unavailable. Check the latest quote details before paying.</p>}
        </> : <p role="status">We couldn’t verify this quote for payment. Refresh the quote details to try again.</p>}
      </div>}
      {!payToConfirm && review && !receipt && !requiresStatusCheck && confirmation.state !== "error" && decline.state === "closed" && (
        <div className="mt-4 grid gap-3 border-t border-ring-primary/12 pt-4 text-sm">
          <ReviewConfiguration review={review} />
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1 shrink-0 accent-ring-primary" checked={acknowledged} disabled={waiting}
              onChange={(event) => setAcknowledged(event.target.checked)} />
            I approve this final quote and ring configuration
          </label>
          <Button type="button" variant="customer-primary" size="customer" className="justify-self-start"
            pending={confirmation.state === "sending"} pendingLabel="Confirming final quote…"
            disabled={stale || writesBlocked || !acknowledged || waiting} onClick={() => void confirmQuote(review.snapshot)}>
            Confirm final quote
          </Button>
        </div>
      )}
      {rejectionReview && decline.state === "closed" && (
        <button ref={declineTrigger} type="button" disabled={stale || writesBlocked || waiting} className={`${actionClass} mt-3`} onClick={() => {
          setAcknowledged(false);
          setDecline({ state: "editing" });
        }}>Decline final quote</button>
      )}
      <Dialog open={Boolean(rejectionReview && (decline.state === "editing" || decline.state === "sending"))}
        onOpenChange={(open) => { if (!open && !waiting) { setReason(""); setDecline({ state: "closed" }); } }}>
        {rejectionReview && <DialogContent appearance="customer" className={documentStyles.orderPrompt} showCloseButton={!waiting}
          onOpenAutoFocus={(event) => { event.preventDefault(); reasonField.current?.focus(); }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(() => (declineTrigger.current ?? quoteTitle.current)?.focus());
          }}>
        <DialogTitle>Decline this <em>quote?</em></DialogTitle>
        <DialogDescription>{quote.quoteNo} · Version {quote.versionNo}. {payToConfirm
          ? "Your order will return to the design stage so you can review what needs to change."
          : "Your order will remain open while Memora reviews your feedback."}</DialogDescription>
        <form className="grid min-w-0 gap-3 text-sm" aria-busy={waiting}
          onSubmit={(event) => {
            event.preventDefault();
            void declineQuote(rejectionReview);
          }}>
          <label className="grid min-w-0 gap-1 font-medium">
            Reason for declining
            <textarea ref={reasonField} required maxLength={1000} rows={3} value={reason} disabled={waiting}
              onChange={(event) => setReason(event.target.value)}
              className="w-full min-w-0 rounded-xl border border-ring-primary/30 bg-transparent px-3 py-2" />
          </label>
          <p className="text-xs text-customer-muted">{reason.length}/1000</p>
          {stale && <p role="alert">Refresh the quote to continue.</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="customer-primary" size="customer" disabled={stale || writesBlocked || !reason.trim()}
              pending={waiting} pendingLabel="Sending…">Send feedback</Button>
            <button className={actionClass} type="button" disabled={waiting} onClick={() => {
              setReason("");
              setDecline({ state: "closed" });
            }}>Back to quote</button>
          </div>
        </form>
        </DialogContent>}
      </Dialog>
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
          <button type="button" className={actionClass} disabled={waiting}
            onClick={() => void readQuote(confirmation.snapshot)}>Check confirmation status</button>
        </div>
      )}
      {receipt && !requiresStatusCheck && (
        <p className="mt-3 text-sm" role="status">
          <span className="block font-semibold">Final quote confirmed.</span>
          {receipt.orderStatus === finalQuoteAwaitingP1 ? "Review the initial payment from your order."
            : receipt.orderStatus === finalQuoteAwaitingP2 ? "Review the production payment from your order."
            : receipt.orderStatus === finalQuoteAwaitingConfirmation ? "Production authorization is pending." : label(receipt.orderStatus)}
        </p>
      )}
      {dedicated && !requiresStatusCheck && (receipt?.orderStatus === finalQuoteAwaitingP1 || receipt?.orderStatus === finalQuoteAwaitingP2) &&
        <button type="button" className={`${buttonClass} mt-3`} onClick={() => openOrderTask("payment")}>Review payment</button>}
      {receipt?.orderStatus === finalQuoteAwaitingConfirmation && authorizationSnapshot && !requiresStatusCheck && (
        <RetryProductionAuthorization key={receipt.confirmationId} scope="account" receipt={receipt} quoteVersion={quote.versionNo}
          snapshot={authorizationSnapshot} buttonClass={buttonClass} onAuthorized={markConfirmed} onCheckStatus={() => void readQuote()} />
      )}
    </div>
  );
}

function QuotedEngraving({ orderId, ringId, itemNo, version, personalizationPackage }: {
  orderId: string; ringId: string; itemNo: number; version: string; personalizationPackage: "FINGERPRINT" | "SOUNDWAVE";
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; asset?: z.output<typeof designPreviewView>["preview"] }>();
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ order: orderId, ring: ringId, version });
    const read = () => fetch(`/api/account/orders/design-review?${query}`, { credentials: "same-origin", cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) });
    void (async () => {
      let asset;
      try {
        let response = await read();
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await read();
        if (response.ok) asset = designPreviewView.parse(await response.json()).preview;
      } catch { /* The ring detail remains available for retry. */ }
      if (!controller.signal.aborted) setResult({ attempt, asset: asset?.ringItemVersionId === version ? asset : undefined });
    })();
    return () => controller.abort();
  }, [attempt, orderId, ringId, version]);
  const pending = result?.attempt !== attempt;
  return <section className="grid min-w-0 gap-2" aria-label={`Ring ${itemNo} approved engraving`}>
    <h3 className="font-medium">Ring {itemNo} · Approved engraving</h3>
    <SavedEngravingPreview asset={pending ? undefined : result?.asset} pending={pending} compact />
    <div className="flex flex-wrap gap-x-3">
      {!pending && <button type="button" className={actionClass} onClick={() => setAttempt((value) => value + 1)}>Refresh engraving</button>}
      <StorefrontLink className={actionClass} href={studioEngravingReviewHref(orderId, ringId, version, personalizationPackage)}>Open ring design</StorefrontLink>
    </div>
  </section>;
}
