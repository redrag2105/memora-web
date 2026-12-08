"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { z } from "zod";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { AccountOrderClaim } from "@/components/account/account-order-claim";
import { GuestOrderLink } from "@/components/account/guest-order-link";
import { buttonVariants } from "@/components/ui/button";
import { CustomerLoading } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { OrderStatusFilter } from "@/components/account/order-status-filter";
import { OrderCancellationRequest } from "@/components/account/order-cancellation-request";
import { OrderProductionAuthorization } from "@/components/account/order-production-authorization";
import { RetryProductionAuthorization } from "@/components/account/retry-production-authorization";
import { AccountPickupStatus } from "@/components/account/account-pickup-status";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { OrderDeliveryAppointment } from "@/components/account/order-delivery-appointment";
import { OrderRedeliveryPayment } from "@/components/account/order-redelivery-payment";
import { ResumePayOs } from "@/components/account/resume-pay-os";
import { OrderPayOsPayment } from "@/components/account/order-pay-os-payment";
import { OrderDeliveryRecipient } from "@/components/account/order-delivery-recipient";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { PreProductionCancellation } from "@/components/account/pre-production-cancellation";
import {
  accountFinalQuoteDetailSchema, finalQuoteAwaitingConfirmation, finalQuoteConfirmationInput, finalQuoteReceiptSchema,
  type finalQuoteReviewSchema,
} from "@/lib/account-final-confirmation";
import { guestInvoiceViewSchema, guestOrderAccessChanged, guestOrdersPageSchema, guestOrderViewSchema, openGuestOrderChannel, type GuestOrdersPage } from "@/lib/guest-orders";
import { guestPaymentHistorySchema, guestPaymentViewSchema, guestReceiptViewSchema } from "@/lib/guest-payments";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import type { OrderListStatus } from "@/lib/account-orders";
import { productionAuthorizationStatus } from "@/lib/order-production-lock";

type Selection = {
  page: number; orderId?: string; quote?: { id: string; versionNo: number }; invoice?: true; payments?: true; paymentId?: string;
  receipt?: true; status?: OrderListStatus;
};
type View = { state: "loading" | "email" | "otp" } |
  { state: "error"; selection: Selection; message: string } |
  { state: "list"; result: GuestOrdersPage; status?: OrderListStatus } |
  { state: "order"; selection: Selection; result: z.output<typeof guestOrderViewSchema> } |
  { state: "quote"; selection: Selection; result: z.output<typeof accountFinalQuoteDetailSchema> } |
  { state: "invoice"; selection: Selection; result: z.output<typeof guestInvoiceViewSchema>["invoice"] } |
  { state: "payments"; selection: Selection; result: z.output<typeof guestPaymentHistorySchema>["payments"] } |
  { state: "payment"; selection: Selection; result: z.output<typeof guestPaymentViewSchema> } |
  { state: "receipt"; selection: Selection; result: z.output<typeof guestReceiptViewSchema>["receipt"] };
type AccessAction = { action: "request"; email: string } | { action: "confirm"; otp: string } | { action: "clear" };

function GuestRingClaim({ orderId, ringNo, target }: { orderId: string; ringNo: number; target: { ringItemId: string; versionId: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button type="button" className={buttonClass} aria-expanded={open} aria-label={`${open ? "Close claim form" : "Start a claim"} for ring ${ringNo}`}
        onClick={() => setOpen(!open)}>{open ? "Close claim form" : "Start a claim"}</button>
      {open && <AccountOrderClaim audience="guest" orderId={orderId} {...target} buttonClass={buttonClass} />}
    </div>
  );
}

type QuoteConfirmation = { state: "sending" } | { state: "check"; message: string } |
  { state: "confirmed"; receipt: z.output<typeof finalQuoteReceiptSchema> };

const ordersPath = "/api/guest/orders";
const firstPage = { page: 1 };
const panelClass = customerUi.panel;
const buttonClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit rounded-full" });
const primaryButton = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit rounded-full" });
const fieldClass = customerUi.control;
const guestPaymentLabels = { DEPOSIT_P1: "Deposit (P1)", FINAL_P3: "Final balance (P3)", FULL_PAYMENT: "Full payment" };
const unavailable = "Guest orders are temporarily unavailable. Please try again.";
const invoiceUnavailable = "The invoice summary is temporarily unavailable. Please try again.";
const paymentUnavailable = "Payment details are temporarily unavailable. Please try again.";
const paymentHistoryUnavailable = "Payment activity is temporarily unavailable. Please try again.";
const receiptUnavailable = "The receipt summary is temporarily unavailable. Please try again.";
const confirmationUncertain = "We could not verify whether the quote was confirmed. Check its status before continuing.";
const orderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const feedbackSchema = z.object({ verification: z.literal("pending").optional(), error: z.string().max(500).optional() });
const successSchema = z.object({ ok: z.literal(true) });
const confirmationResponse = z.object({ confirmation: finalQuoteReceiptSchema });
const labels: Record<string, string> = { PICKUP: "Store pickup", DELIVERY: "Home delivery", AWAITING_P3: "Awaiting final payment", PAYOS: "PayOS" };

function label(value: string) {
  return Object.hasOwn(labels, value) ? labels[value] : value.toLowerCase().replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(value);
}

function orderSelection({ page, orderId, status }: Selection) {
  return { page, orderId, status };
}

function isManualSubview(selection: Selection) {
  return Boolean(selection.invoice || selection.payments || selection.paymentId);
}

function GuestQuoteReview({ review, disabled, confirm }: {
  review: z.output<typeof finalQuoteReviewSchema>; disabled: boolean; confirm: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  return (
    <form className="mt-4 grid gap-3 border-t border-ring-primary/12 pt-4 text-sm" onSubmit={(event) => {
      event.preventDefault();
      if (acknowledged && !disabled) confirm();
    }}>
      <h3 className="text-base font-semibold">Review the final quote</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {review.rings.map((ring) => (
          <li key={ring.itemNo} className="min-w-0 wrap-anywhere">
            <p className="font-medium">Ring {ring.itemNo} · {ring.templateName}</p>
            <p>{ring.materialName} · Size {ring.targetSize} · Version {ring.versionNo}</p>
            {ring.memoryEnabled && <p>Memory enabled</p>}
          </li>
        ))}
      </ul>
      <p className="wrap-anywhere">{review.fulfillment.mode === "PICKUP" ? "Store pickup" : `Deliver to ${review.fulfillment.address.join(", ")}`}</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" required checked={acknowledged} disabled={disabled}
          onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 size-4 shrink-0 accent-ring-primary" />
        I approve this final quote and ring configuration
      </label>
      <button type="submit" className={buttonClass} disabled={!acknowledged || disabled}>Confirm final quote</button>
    </form>
  );
}

export function GuestOrders({ initialOrderId }: { initialOrderId?: string }) {
  const initialSelection = useMemo<Selection>(() => ({ page: firstPage.page, orderId: initialOrderId }), [initialOrderId]);
  const [view, setView] = useState<View>({ state: "loading" });
  const [accessPending, setAccessPending] = useState<AccessAction["action"]>();
  const [accessError, setAccessError] = useState<string>();
  const [quoteConfirmation, setQuoteConfirmation] = useState<QuoteConfirmation>();
  const [linked, setLinked] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const writeRequest = useRef<AbortController | null>(null);
  const quoteAttempted = useRef(false);
  const accessChannel = useRef<BroadcastChannel | null>(null);
  const lastSelection = useRef<Selection>(firstPage);
  const moveFocus = useRef<"heading" | "confirmation" | false>(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmationFeedback = useRef<HTMLParagraphElement>(null);
  const linkHeading = useRef<HTMLHeadingElement>(null);

  const onAccountLinked = useCallback(() => {
    activeRequest.current?.abort();
    setLinked(true);
    accessChannel.current?.postMessage(guestOrderAccessChanged);
  }, []);

  useEffect(() => {
    if (linked) linkHeading.current?.focus();
  }, [linked]);

  const load = useCallback((selection: Selection, focus: typeof moveFocus.current = "heading", background = false) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    lastSelection.current = selection;
    moveFocus.current = focus;
    if (!background) {
      writeRequest.current = null;
      quoteAttempted.current = false;
      setAccessPending(undefined);
      setAccessError(undefined);
      setQuoteConfirmation(undefined);
      setView({ state: "loading" });
    }
    const query = new URLSearchParams(selection.orderId ? { order: selection.orderId } : { page: String(selection.page) });
    if (!selection.orderId && selection.status) query.set("status", selection.status);
    if (selection.quote) {
      query.set("quote", selection.quote.id);
      query.set("quoteVersion", String(selection.quote.versionNo));
    }
    const readInvoice = selection.invoice && !background;
    const readPayments = selection.payments && !background;
    const paymentId = background ? undefined : selection.paymentId;
    const errorMessage = selection.invoice ? invoiceUnavailable : selection.receipt ? receiptUnavailable : selection.paymentId ? paymentUnavailable
      : selection.payments ? paymentHistoryUnavailable : unavailable;
    if (readInvoice) query.set("invoice", "summary");
    if (readPayments) query.set("payments", "history");
    if (paymentId) query.set(selection.receipt ? "receipt" : "payment", paymentId);
    void fetch(`${ordersPath}?${query}`, { signal, cache: "no-store", credentials: "same-origin", redirect: "error" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        signal.throwIfAborted();
        if (response.status === 401) {
          lastSelection.current = firstPage;
          setView({ state: feedbackSchema.safeParse(payload).data?.verification === "pending" ? "otp" : "email" });
        } else if (!response.ok) {
          setView({ state: "error", selection, message: feedbackSchema.safeParse(payload).data?.error ?? errorMessage });
        } else if (readInvoice) {
          const { orderId, invoice } = guestInvoiceViewSchema.parse(payload);
          if (orderId !== selection.orderId) throw new Error(invoiceUnavailable);
          setView({ state: "invoice", selection, result: invoice });
        } else if (readPayments) {
          const { orderId, payments } = guestPaymentHistorySchema.parse(payload);
          if (orderId !== selection.orderId) throw new Error(paymentHistoryUnavailable);
          setView({ state: "payments", selection, result: payments });
        } else if (paymentId) {
          if (selection.receipt) {
            const result = guestReceiptViewSchema.parse(payload);
            if (result.orderId !== selection.orderId || result.paymentId !== paymentId) throw new Error(receiptUnavailable);
            setView({ state: "receipt", selection, result: result.receipt });
          } else {
            const result = guestPaymentViewSchema.parse(payload);
            if (result.orderId !== selection.orderId || result.payment.id !== paymentId) throw new Error(paymentUnavailable);
            setView({ state: "payment", selection, result });
          }
        } else if (selection.quote) {
          const result = accountFinalQuoteDetailSchema.parse(payload);
          if (result.quote.id !== selection.quote.id || result.quote.versionNo !== selection.quote.versionNo ||
              (result.confirmation && (result.confirmation.orderId !== selection.orderId || result.confirmation.quoteId !== selection.quote.id))) {
            throw new Error(unavailable);
          }
          setView({ state: "quote", selection, result });
        } else if (selection.orderId) {
          const result = guestOrderViewSchema.parse(payload);
          if (result.order.id !== selection.orderId) throw new Error(unavailable);
          // Recheck access on focus without rereading private invoice or payment information.
          if (selection.invoice && result.invoiceAvailable === true) return;
          if ((selection.payments || selection.paymentId) && result.paymentsAvailable === true) return;
          const parent = orderSelection(selection);
          lastSelection.current = parent;
          setView({ state: "order", selection: parent, result });
        } else {
          const result = guestOrdersPageSchema.parse(payload);
          if (result.page !== selection.page) throw new Error(unavailable);
          setView({ state: "list", result, status: selection.status });
        }
      }).catch(() => {
        if (!signal.aborted) setView({ state: "error", selection, message: errorMessage });
      }).finally(() => {
        if (activeRequest.current === controller) activeRequest.current = null;
      });
  }, []);

  useEffect(() => {
    const channel = openGuestOrderChannel();
    accessChannel.current = channel;
    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data === guestOrderAccessChanged) load(firstPage, false);
      };
    }
    load(initialSelection, false);
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
      writeRequest.current = null;
      accessChannel.current = null;
      channel?.close();
    };
  }, [initialSelection, load]);

  useEffect(() => {
    if (view.state !== "loading" && moveFocus.current) {
      const target = moveFocus.current === "confirmation" && view.state === "quote" && view.result.confirmation
        ? confirmationFeedback : heading;
      moveFocus.current = false;
      target.current?.focus();
    }
  }, [view]);

  useEffect(() => {
    if (quoteConfirmation?.state === "check" || quoteConfirmation?.state === "confirmed") confirmationFeedback.current?.focus();
  }, [quoteConfirmation]);

  useEffect(() => {
    const recheck = () => {
      if (!linked && !activeRequest.current && ["list", "order", "quote", "invoice", "payments", "payment", "receipt"].includes(view.state)) {
        load(lastSelection.current, false, true);
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (linked || !event.persisted) return;
      const selection = lastSelection.current;
      load(isManualSubview(selection) ? orderSelection(selection) : selection, false);
    };
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [linked, load, view.state]);

  async function updateAccess(input: AccessAction) {
    if (writeRequest.current) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    writeRequest.current = controller;
    setAccessPending(input.action);
    setAccessError(undefined);
    try {
      const clear = input.action === "clear";
      const response = await fetch(clear ? ordersPath : `${ordersPath}/verify`, {
        method: clear ? "DELETE" : "POST", signal, cache: "no-store", credentials: "same-origin", redirect: "error",
        ...(!clear && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setAccessError(feedbackSchema.safeParse(payload).data?.error ?? "Guest order access could not be updated. Please try again.");
        return;
      }
      successSchema.parse(payload);
      accessChannel.current?.postMessage(guestOrderAccessChanged);
      if (input.action === "confirm") load(initialSelection);
      else {
        moveFocus.current = "heading";
        setQuoteConfirmation(undefined);
        setView({ state: clear ? "email" : "otp" });
      }
    } catch {
      if (!signal.aborted) setAccessError("Guest order access could not be checked. Check its status before trying again.");
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (writeRequest.current === controller) {
        writeRequest.current = null;
        setAccessPending(undefined);
      }
    }
  }

  function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = form.get(view.state === "email" ? "email" : "otp");
    if (typeof value !== "string") return;
    void updateAccess(view.state === "email" ? { action: "request", email: value.trim() } : { action: "confirm", otp: value });
  }

  async function confirmQuote() {
    if (writeRequest.current || quoteAttempted.current || view.state !== "quote" || !view.result.review || view.result.confirmation) return;
    const input = finalQuoteConfirmationInput.safeParse({
      orderId: view.selection.orderId, quoteId: view.result.quote.id, quoteVersion: view.result.quote.versionNo,
      snapshot: view.result.review.snapshot, acknowledged: true,
    });
    if (!input.success) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    writeRequest.current = controller;
    quoteAttempted.current = true;
    setQuoteConfirmation({ state: "sending" });
    try {
      const response = await fetch(`${ordersPath}/confirmation`, {
        method: "POST", signal, cache: "no-store", credentials: "same-origin", redirect: "error",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setQuoteConfirmation({ state: "check", message: feedbackSchema.safeParse(payload).data?.error ?? confirmationUncertain });
        return;
      }
      const { confirmation } = confirmationResponse.parse(payload);
      if (confirmation.orderId !== input.data.orderId || confirmation.quoteId !== input.data.quoteId) throw new Error(confirmationUncertain);
      setQuoteConfirmation({ state: "confirmed", receipt: confirmation });
    } catch {
      if (!signal.aborted) setQuoteConfirmation({ state: "check", message: confirmationUncertain });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (writeRequest.current === controller) writeRequest.current = null;
    }
  }

  const auth = view.state === "email" || view.state === "otp";
  const canEndAccess = !auth && view.state !== "loading";
  const pending = accessPending !== undefined || quoteConfirmation?.state === "sending";
  const receipt = view.state === "quote"
    ? quoteConfirmation?.state === "confirmed" ? quoteConfirmation.receipt : view.result.confirmation
    : undefined;
  const authorizationSnapshot = view.state === "quote" ? view.result.confirmation?.snapshot ?? view.result.review?.snapshot : undefined;
  const listStatus = view.state === "list" ? view.status : undefined;
  const errorBack = view.state === "error" && view.selection.orderId && (
    view.selection.receipt ? { label: "Back to payment", selection: { ...orderSelection(view.selection), paymentId: view.selection.paymentId } }
      : view.selection.paymentId ? { label: "Back to payment activity", selection: { ...orderSelection(view.selection), payments: true as const } }
      : view.selection.quote || isManualSubview(view.selection) ? { label: "Back to order", selection: orderSelection(view.selection) }
        : { label: "Back to orders", selection: { page: view.selection.page, status: view.selection.status } }
  );
  if (linked) return (
    <section className={`${panelClass} mt-6`}>
      <h2 ref={linkHeading} tabIndex={-1} className="text-lg font-semibold">Guest orders linked</h2>
      <p className="mt-2 text-sm">Open Account Orders to view these orders while signed in.</p>
      <Link href={initialOrderId ? `/order-status?order=${initialOrderId}` : "/order-status"} prefetch={false} className={`${buttonClass} mt-3`}>View account orders</Link>
    </section>
  );
  return (
    <section className="mt-6 space-y-4" aria-busy={view.state === "loading" || pending}>
      {view.state === "loading" && <CustomerLoading>Loading guest orders…</CustomerLoading>}
      {accessPending && <p role="status">{accessPending === "request" ? "Sending verification code…" : accessPending === "confirm" ? "Verifying email…" : auth ? "Resetting verification…" : "Ending guest access…"}</p>}
      {accessError && (
        <div className={panelClass}>
          <p role="alert" className="text-sm wrap-anywhere">{accessError}</p>
          <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => load(initialSelection)}>Check verification status</button>
        </div>
      )}
      {auth && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">{view.state === "email" ? "Verify your email" : "Enter your verification code"}</h2>
          <p className="mt-2 text-sm">{view.state === "email" ? "Use the email address you used to place your guest order." : "Enter the six-digit code sent to your email."}</p>
          <form key={view.state} className="mt-4 grid max-w-sm gap-3" onSubmit={submitVerification}>
            {view.state === "email" ? (
              <label className="grid gap-1 text-sm font-medium">
                Email address
                <input type="email" name="email" autoComplete="email" maxLength={254} required disabled={pending} className={fieldClass} />
              </label>
            ) : (
              <label className="grid gap-1 text-sm font-medium">
                Verification code
                <input type="text" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={pending} className={fieldClass} />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Please wait…" : view.state === "email" ? "Send verification code" : "Verify email"}
              </button>
              {view.state === "otp" && <button type="button" disabled={pending} className={buttonClass} onClick={() => void updateAccess({ action: "clear" })}>Use a different email</button>}
            </div>
          </form>
        </div>
      )}
      {view.state === "error" && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Could not load this page</h2>
          <p role="alert" className="mt-2 text-sm wrap-anywhere">{view.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending} onClick={() => load(view.selection)}>Try again</button>
            {errorBack && <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load(errorBack.selection)}>{errorBack.label}</button>}
          </div>
        </div>
      )}
      {view.state === "list" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Your guest orders</h2>
            <OrderStatusFilter value={listStatus} disabled={pending} onChange={(status) => load({ page: 1, status })} />
          </div>
          {view.result.orders.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {view.result.orders.map((order) => (
                <li key={order.id} className={panelClass}>
                  <h3 className="font-semibold wrap-anywhere">{order.orderNo}</h3>
                  <p className="mt-1 text-sm">{label(order.status)} · {orderDate.format(new Date(order.createdAt))}</p>
                  <p className="mt-1 text-sm">{order.itemsCount} {order.itemsCount === 1 ? "ring" : "rings"} · {order.totalAmount === null ? "No quote yet" : money(order.totalAmount, order.currency)}</p>
                  <button type="button" className={`${buttonClass} mt-4`} aria-label={`View order ${order.orderNo}`} disabled={pending}
                    onClick={() => load({ page: view.result.page, status: listStatus, orderId: order.id })}>View order</button>
                </li>
              ))}
            </ul>
          ) : <p className={panelClass}>{view.result.page > 1 ? "There are no guest orders on this page."
            : listStatus ? "No guest orders match this status." : "No guest orders were found for this email."}</p>}
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Guest order history pages" className="flex flex-wrap items-center gap-3 text-sm">
              {view.result.page > 1 && <button type="button" className={buttonClass} disabled={pending} onClick={() => load({ page: view.result.page - 1, status: listStatus })}>Previous</button>}
              <span>Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && <button type="button" className={buttonClass} disabled={pending} onClick={() => load({ page: view.result.page + 1, status: listStatus })}>Next</button>}
            </nav>
          )}
        </>
      )}
      {view.state === "order" && (
        <>
          <div className={panelClass}>
            <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load({ page: view.selection.page, status: view.selection.status })}>Back to orders</button>
            <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">Order {view.result.order.orderNo}</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Status</dt><dd>{label(view.result.order.status)}</dd></div>
              <div><dt className="font-medium">Placed</dt><dd>{orderDate.format(new Date(view.result.order.createdAt))}</dd></div>
              {view.result.order.fulfillmentMode && <div><dt className="font-medium">Receiving method</dt><dd>{label(view.result.order.fulfillmentMode)}</dd></div>}
              <div><dt className="font-medium">Last updated</dt><dd>{orderTime.format(new Date(view.result.order.updatedAt))}</dd></div>
            </dl>
            {(view.result.invoiceAvailable || view.result.paymentsAvailable) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {view.result.invoiceAvailable && <button type="button" className={buttonClass} disabled={pending}
                  onClick={() => load({ ...view.selection, invoice: true })}>View invoice summary</button>}
                {view.result.paymentsAvailable && <button type="button" className={buttonClass} disabled={pending}
                  onClick={() => load({ ...view.selection, payments: true })}>View payment activity</button>}
              </div>
            )}
          </div>
          {view.result.paymentsAvailable && (view.result.order.status === "READY_FOR_HANDOVER" || view.result.order.status === "AWAITING_P1") && (
            <section className={panelClass}>
              <h3 className="text-lg font-semibold">Order payment</h3>
              <OrderPayOsPayment key={view.result.order.id} scope="guest" orderId={view.result.order.id} buttonClass={buttonClass} />
            </section>
          )}
          {productionAuthorizationStatus.safeParse(view.result.order.status).success && (
            <OrderProductionAuthorization key={`production-${view.result.order.id}`} orderId={view.result.order.id} scope="guest"
              buttonClass={buttonClass} panelClass={panelClass} onGuestAccessExpired={() => load(view.selection, false)} />
          )}
          {view.result.storeHandoverStatusAvailable && <AccountPickupStatus key={view.result.order.id}
            orderId={view.result.order.id} pickupReady={view.result.order.status === "READY_FOR_HANDOVER"}
            buttonClass={buttonClass} panelClass={panelClass}
            onGuestAccessExpired={() => load(view.selection, false)} />}
          {view.result.order.fulfillmentMode === "DELIVERY" && ["READY_FOR_HANDOVER", "COMPLETED"].includes(view.result.order.status) && (
            <>
              <OrderDeliveryQr key={`delivery-${view.result.order.id}`} orderId={view.result.order.id} scope="guest"
                buttonClass={buttonClass} panelClass={panelClass} />
              {view.result.order.status === "READY_FOR_HANDOVER" && (
                <>
                  <OrderDeliveryAppointment key={`appointment-${view.result.order.id}`} orderId={view.result.order.id} scope="guest"
                    buttonClass={buttonClass} panelClass={panelClass} />
                  <OrderDeliveryAddress key={`address-lookup-${view.result.order.id}`} scope="guest" orderId={view.result.order.id}
                    buttonClass={buttonClass} panelClass={panelClass} />
                  <OrderRedeliveryPayment key={`redelivery-payment-${view.result.order.id}`} orderId={view.result.order.id} scope="guest"
                    buttonClass={buttonClass} panelClass={panelClass} />
                </>
              )}
              <OrderDeliveryRecipient key={`recipient-${view.result.order.id}`} orderId={view.result.order.id} scope="guest"
                buttonClass={buttonClass} panelClass={panelClass} />
            </>
          )}
          <OrderCancellationRequest key={`cancel-${view.result.order.id}`} actor="guest" orderId={view.result.order.id}
            orderStatus={view.result.order.status} current={view.result.cancellation} buttonClass={buttonClass} panelClass={panelClass} />
          <PreProductionCancellation key={`cancel-before-production-${view.result.order.id}`} audience="guest" orderId={view.result.order.id}
            orderNo={view.result.order.orderNo} orderStatus={view.result.order.status} buttonClass={buttonClass} panelClass={panelClass}
            onCheckOrder={() => load(view.selection, false)} />
          {view.result.rings.length > 0 && (
            <div className={panelClass}>
              <h3 className="text-lg font-semibold">Rings in this order</h3>
              <ul className="mt-2 divide-y divide-ring-primary/12 text-sm">
                {view.result.rings.map((ring) => (
                  <li key={ring.itemNo} className="py-2 wrap-anywhere">
                    <strong>Ring {ring.itemNo}</strong> · {ring.templateName}
                    {ring.claimTarget && canStartOrderClaim(view.result.order) && (
                      <GuestRingClaim key={`${view.result.order.id}:${ring.claimTarget.versionId}`} orderId={view.result.order.id}
                        ringNo={ring.itemNo} target={ring.claimTarget} />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className={panelClass}>
            <h3 className="text-lg font-semibold">Quotes</h3>
            {view.result.quotes.state === "unavailable" ? <p className="mt-2 text-sm">Quotes are temporarily unavailable.</p> : view.result.quotes.value.length === 0 ? (
              <p className="mt-2 text-sm">No published quotes are available.</p>
            ) : (
              <ul className="mt-2 divide-y divide-ring-primary/12 text-sm">
                {view.result.quotes.value.map((quote) => (
                  <li key={quote.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-semibold">{quote.quoteNo}</p>
                      <p>{`Version ${quote.versionNo} · ${label(quote.status)} · ${money(quote.totalAmount, quote.currency)}`}</p>
                    </div>
                    <button type="button" className={buttonClass} aria-label={`View quote ${quote.quoteNo}`} disabled={pending}
                      onClick={() => load({ ...view.selection, quote: { id: quote.id, versionNo: quote.versionNo } })}>View quote</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {view.state === "quote" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending} onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">Quote {view.result.quote.quoteNo}</h2>
          <p className="mt-1 text-sm">Version {view.result.quote.versionNo} · {label(receipt ? "ACCEPTED" : view.result.quote.status)}</p>
          {view.result.lines.length > 0 && (
            <ul className="mt-3 divide-y divide-ring-primary/12 border-y border-ring-primary/12 text-sm">
              {view.result.lines.map((line, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="min-w-0 wrap-anywhere">{line.ringNumber && <strong>Ring {line.ringNumber} · </strong>}{line.description?.trim() || label(line.componentType)}
                    <span className="block">{line.quantity} × {money(line.unitAmount, view.result.quote.currency)}</span>
                  </span>
                  <span>{money(line.lineAmount, view.result.quote.currency)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm font-semibold">Quote total · {money(view.result.quote.totalAmount, view.result.quote.currency)}</p>
          {view.result.review && !quoteConfirmation && !receipt && (
            <GuestQuoteReview key={view.result.review.snapshot} review={view.result.review} disabled={pending}
              confirm={() => void confirmQuote()} />
          )}
          {quoteConfirmation?.state === "sending" && <p role="status" className="mt-3 text-sm">Confirming final quote…</p>}
          {quoteConfirmation?.state === "check" && (
            <div className="mt-3 grid justify-items-start gap-2 text-sm">
              <p ref={confirmationFeedback} tabIndex={-1} role="alert" className="wrap-anywhere">{quoteConfirmation.message}</p>
              <button type="button" className={buttonClass} disabled={pending} onClick={() => load(view.selection, "confirmation")}>Check confirmation status</button>
            </div>
          )}
          {receipt && quoteConfirmation?.state !== "check" && (
            <p ref={confirmationFeedback} tabIndex={-1} role="status" className="mt-3 text-sm">
              <span className="block font-semibold">Final quote confirmed.</span>
              {receipt.orderStatus === "AWAITING_P1" ? "Your deposit is due before production can begin."
                : receipt.orderStatus === finalQuoteAwaitingConfirmation ? "Production authorization is pending." : label(receipt.orderStatus)}
            </p>
          )}
          {receipt?.orderStatus === "AWAITING_P1" && quoteConfirmation?.state !== "check" && (
            <div className="mt-3">
              <OrderPayOsPayment key={receipt.orderId} scope="guest" orderId={receipt.orderId} buttonClass={buttonClass} />
            </div>
          )}
          {receipt?.orderStatus === finalQuoteAwaitingConfirmation && quoteConfirmation?.state !== "check" && authorizationSnapshot && (
              <RetryProductionAuthorization key={receipt.confirmationId} scope="guest" receipt={receipt} quoteVersion={view.result.quote.versionNo}
                snapshot={authorizationSnapshot} buttonClass={buttonClass}
                onAuthorized={(updated) => setQuoteConfirmation({ state: "confirmed", receipt: updated })}
                onCheckStatus={() => load(view.selection, "confirmation")} />
          )}
        </div>
      )}
      {view.state === "invoice" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold">Invoice summary</h2>
          {view.result.state === "ready" ? (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Invoice number</dt><dd className="wrap-anywhere">{view.result.value.invoiceNo}</dd></div>
              <div><dt className="font-medium">Issued</dt><dd><time dateTime={view.result.value.issuedAt}>{orderDate.format(new Date(view.result.value.issuedAt))}</time></dd></div>
              <div><dt className="font-medium">Total</dt><dd>{money(view.result.value.totalAmount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Paid</dt><dd>{money(view.result.value.totalPaidAmount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Remaining</dt><dd>{money(view.result.value.remainingAmount, view.result.value.currency)}</dd></div>
            </dl>
          ) : <p className="mt-3 text-sm" role="status">No invoice has been issued for this order yet.</p>}
          {view.result.state === "ready" && view.selection.orderId && (
            <AccountDocumentDownload key={view.selection.orderId} guest orderId={view.selection.orderId} className={`${buttonClass} gap-2`} />
          )}
          <button type="button" className={`${buttonClass} mt-4`} disabled={pending}
            onClick={() => load(view.selection)}>Refresh invoice summary</button>
        </div>
      )}
      {view.state === "payments" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold">Payment activity</h2>
          {view.result.length > 0 ? (
            <ul className="mt-2 divide-y divide-ring-primary/12">
              {view.result.map((payment) => {
                const amount = money(payment.amount, payment.currency);
                const status = label(payment.status);
                const date = orderTime.format(new Date(payment.requestedAt));
                return (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-semibold">{guestPaymentLabels[payment.paymentStage]} · {amount} · {status}</p>
                      <p className="mt-1">Requested <time dateTime={payment.requestedAt}>{date}</time> (Vietnam time)</p>
                    </div>
                    <button type="button" className={buttonClass} disabled={pending} aria-label={`View ${guestPaymentLabels[payment.paymentStage]}, ${amount}, ${status}, requested ${date}`}
                      onClick={() => load({ ...orderSelection(view.selection), paymentId: payment.id })}>View payment</button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm">No payment transactions are available.</p>}
        </div>
      )}
      {view.state === "payment" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load({ ...orderSelection(view.selection), payments: true })}>Back to payment activity</button>
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold">Payment details</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Stage</dt><dd>{guestPaymentLabels[view.result.payment.paymentStage]}</dd></div>
            <div><dt className="font-medium">Status</dt><dd aria-live="polite">{label(view.result.payment.status)}</dd></div>
            <div><dt className="font-medium">Amount</dt><dd>{money(view.result.payment.amount, view.result.payment.currency)}</dd></div>
            {view.result.payment.paymentMethod && <div><dt className="font-medium">Method</dt><dd>{label(view.result.payment.paymentMethod)}</dd></div>}
            <div><dt className="font-medium">Requested</dt><dd><time dateTime={view.result.payment.requestedAt}>{orderTime.format(new Date(view.result.payment.requestedAt))}</time></dd></div>
            {view.result.payment.completedAt && <div><dt className="font-medium">Completed</dt><dd><time dateTime={view.result.payment.completedAt}>{orderTime.format(new Date(view.result.payment.completedAt))}</time></dd></div>}
            {view.result.payment.failedAt && <div><dt className="font-medium">Failed</dt><dd><time dateTime={view.result.payment.failedAt}>{orderTime.format(new Date(view.result.payment.failedAt))}</time></dd></div>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load(view.selection)}>Refresh payment status</button>
            {view.result.canResumePayOs && <ResumePayOs key={view.result.payment.id} scope="guest" orderId={view.result.orderId}
              paymentId={view.result.payment.id} amount={view.result.payment.amount} buttonClass={buttonClass} />}
            {view.result.receiptAvailable === true && <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load({ ...view.selection, receipt: true })}>View receipt summary</button>}
          </div>
        </div>
      )}
      {view.state === "receipt" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load({ ...orderSelection(view.selection), paymentId: view.selection.paymentId })}>Back to payment</button>
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold">Receipt summary</h2>
          {view.result.state === "ready" ? (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Receipt number</dt><dd className="wrap-anywhere">{view.result.value.receiptNo}</dd></div>
              <div><dt className="font-medium">Amount</dt><dd>{money(view.result.value.amount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Method</dt><dd>{label(view.result.value.paymentMethod)}</dd></div>
              <div><dt className="font-medium">Paid (Vietnam time)</dt><dd><time dateTime={view.result.value.completedAt}>{orderTime.format(new Date(view.result.value.completedAt))}</time></dd></div>
              <div><dt className="font-medium">Issued (Vietnam time)</dt><dd><time dateTime={view.result.value.issuedAt}>{orderTime.format(new Date(view.result.value.issuedAt))}</time></dd></div>
            </dl>
          ) : <p className="mt-3 text-sm" role="status">No receipt has been issued for this payment yet.</p>}
          {view.result.state === "ready" && view.selection.orderId && view.selection.paymentId && (
            <AccountDocumentDownload key={view.selection.paymentId} guest orderId={view.selection.orderId} transactionId={view.selection.paymentId}
              className={`${buttonClass} gap-2`} />
          )}
          <button type="button" className={`${buttonClass} mt-4`} disabled={pending}
            onClick={() => load(view.selection)}>Refresh receipt summary</button>
        </div>
      )}
      {(view.state === "list" || view.state === "email") &&
        <GuestOrderLink recoverOnly={view.state === "email"} orderId={initialOrderId}
          done={onAccountLinked} panelClass={panelClass} buttonClass={buttonClass} />}
      {canEndAccess && <button type="button" disabled={pending} className={buttonClass} onClick={() => void updateAccess({ action: "clear" })}>End guest access</button>}
    </section>
  );
}
