"use client";

import { OperationalDialog } from "@/components/ui/folio-dialogs";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, ArrowUpRight } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { orderPaymentView, type OrderPaymentView } from "@/lib/order-payment";
import { cn } from "@/lib/utils";
import { orderPaymentStageLabel } from "@/lib/orders/order-customer-status";
import { actionClass } from "./orders/order-actions";
import { orderMoney, orderTime } from "./orders/order-detail-layout";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { DepositTransfer, PayOsTransferPanel } from "./pay-os-transfer-panel";
import { accountClient } from "@/lib/account-client";
import styles from "./payment-confirmed.module.css";
import deposit from "@/components/cart/deposit.module.css";

const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "We couldn't check the current payment. Try again.";
type Review = Extract<OrderPaymentView, { state: "review" }>;
export type PaymentConfirmation = Extract<OrderPaymentView, { state: "confirmed" }>;
type Checkout = NonNullable<Review["checkout"]>;
type Due = { stage: string; amountDue: number; expiresAt?: string; currency: string };
type PaymentAttempt = Pick<PaymentConfirmation, "amount" | "stage"> & { id: string; expiresAt: string };
const celebratedAttempts = new Set<string>();
const depositReturnKey = "memora:payos-first-deposit";
const depositReturn = z.object({ scope: z.enum(["account", "guest"]), orderId: z.uuid(), attempt: z.object({
  id: z.uuid(), amount: z.int().positive(), stage: z.literal("DEPOSIT_P1"), expiresAt: z.iso.datetime({ offset: true }),
}) });

function readDepositReturn(scope: "account" | "guest", orderId: string) {
  try {
    const saved = depositReturn.safeParse(JSON.parse(sessionStorage.getItem(depositReturnKey) ?? "null")).data;
    if (saved?.scope === scope && saved.orderId === orderId && Date.parse(saved.attempt.expiresAt) + 24 * 60 * 60_000 > Date.now()) return saved.attempt;
  } catch { /* The signed-in or verified order remains accessible without storage. */ }
}

function rememberDepositReturn(scope: "account" | "guest", orderId: string, attempt: PaymentAttempt) {
  if (attempt.stage !== "DEPOSIT_P1") return;
  try { sessionStorage.setItem(depositReturnKey, JSON.stringify({ scope, orderId, attempt })); } catch { /* Optional storage. */ }
}

function matchesAttempt(payment: PaymentConfirmation, attempt?: PaymentAttempt) {
  return Boolean(attempt && payment.attemptId === attempt.id && payment.amount === attempt.amount && payment.stage === attempt.stage);
}

export function useDepositReturn(scope: "account" | "guest", orderId: string, enabled: boolean) {
  const [result, setResult] = useState<{ orderId: string; payment: PaymentConfirmation }>();
  useEffect(() => {
    if (!enabled) return;
    const attempt = readDepositReturn(scope, orderId);
    if (!attempt) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ order: orderId, attempt: attempt.id });
    void fetch(`/api/${scope}/orders/payment?${query}`, {
      credentials: "same-origin", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
    }).then(async (response) => {
      if (!response.ok) return;
      const payment = orderPaymentView.safeParse(await response.json()).data;
      if (!controller.signal.aborted && payment?.state === "confirmed" && matchesAttempt(payment, attempt)) setResult({ orderId, payment });
    }).catch(() => { /* The order status and payment history remain available. */ });
    return () => controller.abort();
  }, [enabled, orderId, scope]);
  return result?.orderId === orderId ? result.payment : undefined;
}

export function PaymentConfirmed({ payment, order, className }: {
  payment: PaymentConfirmation; order?: { reference: string; personalized?: boolean }; className?: string;
}) {
  const firstDeposit = payment.stage === "DEPOSIT_P1";
  const mark = useRef<HTMLSpanElement>(null);
  const { attemptId } = payment;
  useEffect(() => {
    if (!firstDeposit || !mark.current || celebratedAttempts.has(attemptId)) return;
    celebratedAttempts.add(attemptId);
    try {
      const key = `memora:payment-celebrated:${attemptId}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* The in-page record also prevents a replay. */ }
    mark.current.dataset.celebrate = "true";
  }, [attemptId, firstDeposit]);
  return <div role="status" className={cn("flex items-start gap-3 rounded-xl border border-ring-accent/45 bg-ring-background-warm px-4 py-3.5 text-customer-ink", className)}>
    <span key={attemptId} ref={mark} className={styles.mark} aria-hidden="true">
      <CheckCircle2 className="size-5" />
      {firstDeposit && <span className={styles.confetti}>{[0, 1, 2, 3, 4, 5].map((piece) => <i key={piece} />)}</span>}
    </span>
    <div>
      <p className="font-semibold">{firstDeposit ? "Your deposit has been received." : "Payment received"}</p>
      <p className="text-sm">{orderPaymentStageLabel(payment.stage)} · {orderMoney(payment.amount, "VND")}</p>
      {firstDeposit && order && <>
        <p className="mt-1 text-sm">Order <strong className="wrap-anywhere">{order.reference}</strong></p>
        <p className="mt-1 text-sm leading-relaxed text-customer-muted">{order.personalized
          ? "Continue to the personalization instructions in your order."
          : "Track production in your order. We’ll let you know when your ring is ready for pickup or delivery."}</p>
        <a href="#order-rings" className={cn(actionClass, "mt-2")}>View order</a>
      </>}
    </div>
  </div>;
}

export function OrderPayOsPayment({ orderId, scope, due, deliveryHold, emphasized = true, disabled = false, checkoutFlow = false,
  depositOrder, startDeposit = false, saveHref, onAccessExpired, onOrderUpdated, onPaymentConfirmed, onPaymentPending }: {
  orderId: string; scope: "account" | "guest"; due?: Due; deliveryHold?: { date: string; payBy: string }; emphasized?: boolean; disabled?: boolean;
  checkoutFlow?: boolean;
  startDeposit?: boolean;
  depositOrder?: number;
  saveHref?: string;
  onAccessExpired?: () => void; onOrderUpdated?: () => void;
  onPaymentConfirmed?: (payment: PaymentConfirmation) => void;
  onPaymentPending?: (pending: boolean) => void;
}) {
  const staleOrder = useOrderWritesBlocked();
  const writesBlocked = staleOrder || disabled;
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<Review | { state: "unavailable" }>();
  const [checkout, setCheckout] = useState<Checkout>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmed, setConfirmed] = useState<PaymentConfirmation>();
  const [checkingOutcome, setCheckingOutcome] = useState(false);
  const [qrOpen, setQrOpen] = useState(startDeposit);
  const requested = useRef(startDeposit);
  const payButton = useRef<HTMLButtonElement>(null);
  const attempt = useRef<PaymentAttempt>(undefined);
  const refresh = useEffectEvent((quiet: boolean) => { void load(undefined, quiet); });
  useEffect(() => {
    attempt.current = readDepositReturn(scope, orderId);
    refresh(false);
    const revisit = () => { if (document.visibilityState === "visible") refresh(true); };
    window.addEventListener("focus", revisit);
    window.addEventListener("pageshow", revisit);
    document.addEventListener("visibilitychange", revisit);
    return () => {
      window.removeEventListener("focus", revisit);
      window.removeEventListener("pageshow", revisit);
      document.removeEventListener("visibilitychange", revisit);
      active.current?.abort();
      active.current = null;
    };
  }, [orderId, scope]);

  useEffect(() => {
    if (!checkout && !checkingOutcome) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh(true);
    }, 8_000);
    const expiry = checkout && window.setTimeout(() => {
      setCheckout(undefined);
      setView(undefined);
      setCheckingOutcome(Boolean(attempt.current));
      refresh(false);
    }, Math.max(0, Date.parse(checkout.expiresAt) - Date.now()));
    return () => { window.clearTimeout(expiry); window.clearInterval(interval); };
  }, [checkout, checkingOutcome]);

  async function load(snapshot?: string, quiet = false) {
    if (active.current || confirmed || (snapshot && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    if (!quiet) setPending(true);
    setError(undefined);
    const path = `/api/${scope}/orders/payment`;
    try {
      const query = new URLSearchParams({ order: orderId, ...(attempt.current && { attempt: attempt.current.id }) });
      const request = (write?: string) => fetch(write ? path : `${path}?${query}`, {
        ...(write && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot: write,
          ...(checkoutFlow && { returnToCheckout: true }) }) }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
        credentials: "same-origin", redirect: "error", cache: "no-store",
      });
      let response = await request(snapshot);
      let submitted = Boolean(snapshot);
      if (scope === "account" && response.status === 401) {
        const session = await accountClient.recoverSession();
        controller.signal.throwIfAborted();
        if (session.state === "signed-in") {
          response = await request();
          submitted = false;
        }
      }
      const payload: unknown = await response.json().catch(() => undefined);
      controller.signal.throwIfAborted();
      if (!response.ok) {
        if (snapshot || [401, 403, 404, 410].includes(response.status)) {
          setView(undefined);
          setCheckout(undefined);
        }
        if ([401, 403, 404, 410].includes(response.status)) onAccessExpired?.();
        setError(failure.safeParse(payload).data?.error ?? unavailable);
        return;
      }
      const next = orderPaymentView.parse(payload);
      if ((next.state === "review" || next.state === "confirmed") &&
          (next.stage !== "DEPOSIT_P1" && next.stage !== "FINAL_P3" || (checkoutFlow || depositOrder !== undefined) && next.stage !== "DEPOSIT_P1" ||
            depositOrder !== undefined && next.amount !== depositOrder ||
            due && (next.stage !== due.stage || next.amount !== due.amountDue))) {
        setView(undefined);
        setCheckout(undefined);
        setError("The payment amount or stage changed. Review the current payment before continuing.");
        return;
      }
      if (next.state === "confirmed") {
        if (!matchesAttempt(next, attempt.current)) throw new Error("Unexpected confirmed payment");
        attempt.current = undefined;
        setCheckingOutcome(false);
        setCheckout(undefined);
        setConfirmed(next);
        onPaymentConfirmed?.(next);
        onOrderUpdated?.();
        return true;
      }
      if (next.state === "checkout") {
        if (!submitted || Date.parse(next.expiresAt) <= Date.now()) {
          setView(undefined);
          setError("This payment expired. Check the current amount again.");
          return;
        }
        if (next.attemptId && view?.state === "review") {
          attempt.current = { id: next.attemptId, amount: view.amount, stage: view.stage, expiresAt: next.expiresAt };
          rememberDepositReturn(scope, orderId, attempt.current);
        }
        setCheckingOutcome(false);
        onPaymentPending?.(true);
        setCheckout(next);
        return true;
      }
      if (submitted) throw new Error("Unexpected payment result");
      const waitingForOutcome = next.state === "unavailable" && attempt.current &&
        Date.now() <= Date.parse(attempt.current.expiresAt) + 120_000;
      setCheckingOutcome(Boolean(waitingForOutcome));
      setView(next);
      if (next.state === "review") onPaymentPending?.(next.pending);
      if (next.state === "review" && next.checkout && Date.parse(next.checkout.expiresAt) > Date.now()) {
        const incoming = next.checkout;
        if (incoming.attemptId) {
          attempt.current = { id: incoming.attemptId, amount: next.amount, stage: next.stage, expiresAt: incoming.expiresAt };
          rememberDepositReturn(scope, orderId, attempt.current);
        }
        setCheckout((previous) => previous?.url === incoming.url && previous.expiresAt === incoming.expiresAt &&
          previous.qrCode === incoming.qrCode ? previous : incoming);
      } else {
        setCheckout(undefined);
      }
    } catch {
      if (!controller.signal.aborted) {
        if (snapshot) setView(undefined);
        setError(snapshot ? "We couldn't open this payment. Check the current status before trying again." : unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!quiet && !controller.signal.aborted) setPending(false);
    }
  }

  const review = view?.state === "review" ? view : undefined;
  const amount = review?.amount ?? due?.amountDue;
  const stage = review?.stage ?? due?.stage;
  const deadline = review?.deadline ?? (due && due.stage === stage && due.amountDue === amount && due.currency === "VND" ? due.expiresAt : undefined);
  const validCheckout = !writesBlocked ? checkout : undefined;
  // Only the explicit click on the live review can initiate a fresh transfer on mount.
  // A reload or order link can resume a QR but must not create a payment.
  const begin = useEffectEvent((snapshot: string) => { void load(snapshot); });
  useEffect(() => {
    if (!requested.current || pending || (!view && !error)) return;
    requested.current = false;
    if (checkoutFlow && review && !review.pending && !review.checkout && !writesBlocked && !error && qrOpen)
      begin(review.snapshot);
  }, [checkoutFlow, view, review, pending, error, writesBlocked, qrOpen]);
  if (confirmed) return <PaymentConfirmed payment={confirmed} />;
  if (checkoutFlow || depositOrder !== undefined || stage === "DEPOSIT_P1") {
    const unavailableNow = !review || writesBlocked;
    return <div id={checkoutFlow ? undefined : "order-payment-due"} className={checkoutFlow ? deposit.payment : undefined}>
      {!checkoutFlow && amount !== undefined && <>
        <div data-due-amount>
          <h2 id="order-payment-title">50% deposit</h2>
          <strong>{orderMoney(amount, "VND")}</strong>
        </div>
        <div data-due-note>
          <p>Your deposit covers half the product total. The balance follows quality checks.</p>
          <p>Bank transfer via PayOS</p>
        </div>
      </>}
      {review && <Button ref={payButton} type="button" variant="customer-primary" size="customer" className={deposit.primary}
        disabled={writesBlocked || pending} onClick={() => {
          setQrOpen(true);
          if (!validCheckout) void load(review.snapshot);
        }}>Pay deposit <ArrowRight aria-hidden /></Button>}
      {saveHref && <Button asChild variant="customer-secondary" size="customer-lg">
        <a href={saveHref}>View order</a>
      </Button>}
      {!qrOpen && unavailableNow && <>
        <p role="status">{error ?? (pending ? "Checking payment availability…" : checkingOutcome ?
          "Checking the outcome of your transfer…" : "Payment is unavailable. Check the current status.")}</p>
        {!pending && <button type="button" className={actionClass} onClick={() => void load()}>Check payment status</button>}
      </>}
      <OperationalDialog open={qrOpen} onOpenChange={open => { requested.current = false; setQrOpen(open); }}
        onCloseAutoFocus={event => { event.preventDefault(); payButton.current?.focus({ preventScroll: true }); }}
        contentClassName={deposit.transfer} atelierMotion title={<>Pay your <em>deposit</em></>}
        description="PayOS · Bank transfer">
        {validCheckout && amount !== undefined ? <DepositTransfer checkout={validCheckout} amount={amount} />
          : !error && <div className={deposit.progress} role="status">{pending || !view ? "Preparing your transfer…"
            : review?.pending ? "We’re checking your transfer. Wait for confirmation before paying again." : review ? "Close this window and select Pay deposit to open a new transfer." : "No active transfer is available."}</div>}
        {error && <CustomerNotice tone="error">{error}</CustomerNotice>}
        <div className={deposit.manage}>
          {validCheckout && <a href={validCheckout.url} rel="noreferrer">Open PayOS <ArrowUpRight size={17} aria-hidden /></a>}
          <button type="button" disabled={pending} onClick={() => void load()}>{pending ? "Checking…" : "Check payment status"}</button>
        </div>
      </OperationalDialog>
    </div>;
  }
  return <section tabIndex={-1} id="order-payment-due" data-transfer={validCheckout ? "open" : undefined} aria-labelledby="order-payment-title" className={cn("scroll-mt-24",
    "min-w-0 scroll-mt-24 rounded-2xl border border-customer-border/40 bg-customer-surface p-4 sm:p-5",
    emphasized && "border-ring-accent/55 bg-ring-background-warm",
  )}>

      <div data-due-amount>
        <h2 id="order-payment-title">{stage === "FINAL_P3" ? "Balance due" : stage ? orderPaymentStageLabel(stage) : "Order payment"}</h2>
        {amount !== undefined && <strong>{orderMoney(amount, "VND")}</strong>}
      </div>
      <div data-due-note>
        {stage === "FINAL_P3" && deliveryHold && <p>Pay by <time dateTime={deliveryHold.payBy}>{orderTime.format(new Date(deliveryHold.payBy))}</time> (Vietnam time)
          {" "}to keep your {new Intl.DateTimeFormat("en-GB", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(deliveryHold.date))} delivery.</p>}
        <p>Bank transfer via PayOS</p>
      </div>
    {deadline && stage === "FINAL_P3" && deadline !== deliveryHold?.payBy && <p className="mt-2 text-sm text-customer-muted">Due <time dateTime={deadline}>{orderTime.format(new Date(deadline))}</time> (Vietnam time)</p>}
    {validCheckout && amount !== undefined ? <PayOsTransferPanel checkout={validCheckout} amount={amount} /> : <>
      {review && <Button type="button" variant="customer-primary" size="customer" className="mt-4 w-fit"
        disabled={writesBlocked} pending={pending} pendingLabel="Opening payment…" onClick={() => void load(review.snapshot)}>
        {review.pending ? "Open current payment" : stage === "FINAL_P3" ? "Pay balance" : "Show payment QR"} <ArrowUpRight size={19} aria-hidden />
      </Button>}
      {!view && !error && <div className="mt-4" data-loading-region role="status">
        <span className="sr-only">Checking payment availability…</span>
        <Skeleton className="h-11 w-38 rounded-(--radius-action)" />
      </div>}
      {(view?.state === "unavailable" || checkingOutcome) && <p role="status" className="mt-3 text-sm">
        {checkingOutcome ? "Checking the outcome of your transfer…" : "No online payment is available for this order right now."}
      </p>}
    </>}
    {error && <CustomerNotice tone="error" appearance="panel" className="mt-3">{error}</CustomerNotice>}
    {(validCheckout || error || view?.state === "unavailable") && <button type="button" className={cn(actionClass, "mt-2")}
      disabled={pending} onClick={() => void load()}>Check payment status</button>}
  </section>;
}
