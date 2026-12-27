"use client";

import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRouter } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { GuestOrderOverview } from "./orders/guest-order-overview";
import { OrderDeliveryAppointment } from "./order-delivery-appointment";
import { deliveryNoticeOrderHref } from "@/lib/delivery-appointment";
import { GuestOrderSubviews } from "./orders/guest-order-subviews";
import { OrderDocumentDialog, OrderDocumentLoading } from "./orders/order-document-frame";
import { OrderQuoteReview } from "./orders/order-quote-review";
import { GuestOrdersNavigation, GuestOrderVerification, GuestOrderVerificationLoading } from "./orders/guest-order-verification";
import { guestAccessSuccess, guestConfirmationResponse, guestOrderFeedback, guestOrderMessages, orderSelection,
  type AccessAction, type Selection, type QuoteConfirmation, type View } from "./orders/guest-order-view";
import { OrderDetailSkeleton } from "./orders/order-detail-layout";
import { useOrderTask } from "./orders/order-task";
import { GuestOrderLink } from "@/components/account/guest-order-link";
import { buttonVariants } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { OrderGallery } from "@/components/account/orders/order-gallery";
import { fetchOrderView } from "@/components/account/orders/order-gallery-client";
import { OrdersHeading } from "@/components/account/orders/order-gallery-controls";
import { backToOrderGallery, closeOrderTask } from "@/components/account/orders/order-gallery-navigation";
import { accountFinalQuoteDetailSchema, finalQuoteConfirmationInput } from "@/lib/account-final-confirmation";
import { guestInvoiceViewSchema, guestOrderAccessChanged, guestOrdersPageSchema, guestOrderViewSchema, openGuestOrderChannel } from "@/lib/guest-orders";
import { guestPaymentViewSchema } from "@/lib/guest-payments";
import { OrderWriteBoundary } from "./orders/order-write-scope";
import { getQuoteAttempt, quoteAttemptKey, setQuoteAttempt } from "./orders/quote-attempt";

const ordersPath = "/api/guest/orders";
const firstPage = { page: 1 };
const panelClass = customerUi.panel;
const buttonClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const { unavailable, invoiceUnavailable, paymentUnavailable, confirmationUncertain } = guestOrderMessages;
function isManualSubview(selection: Selection) {
  return Boolean(selection.invoice || selection.paymentId);
}

function guestDocumentTitle(selection: Selection) {
  if (selection.invoice) return "Invoice summary";
  return "Transaction details";
}
export function GuestOrders({ initialOrderId, deliveryNoticeId, returnTo }: {
  initialOrderId?: string; deliveryNoticeId?: string; returnTo?: string;
}) {
  const router = useRouter();
  const navigate = useStorefrontNavigation();
  const task = useOrderTask();
  const quoteId = initialOrderId && task?.kind === "quote" ? task.id : undefined;
  const quoteVersion = task?.kind === "quote" ? task.versionNo : undefined;
  const initialSelection = useMemo<Selection>(() => ({ page: firstPage.page, orderId: initialOrderId,
    quote: quoteId && quoteVersion ? { id: quoteId, versionNo: quoteVersion } : undefined,
  }), [initialOrderId, quoteId, quoteVersion]);
  const [view, setView] = useState<View>({ state: "loading" });
  const [documentSelection, setDocument] = useState<Selection>();
  const [retainedOrder, setRetainedOrder] = useState<Extract<View, { state: "order" }>>();
  const retainedOrderRef = useRef(retainedOrder);
  const [accessPending, setAccessPending] = useState<AccessAction["action"]>();
  const [accessError, setAccessError] = useState<string>();
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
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
    if (writeRequest.current) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    const document = Boolean(selection.quote || isManualSubview(selection));
    const retained = retainedOrderRef.current?.result.order.id === selection.orderId ? retainedOrderRef.current : undefined;
    lastSelection.current = selection;
    moveFocus.current = document && focus === "heading" ? false : focus;
    if (!background) {
      quoteAttempted.current = false;
      setAccessPending(undefined);
      setAccessError(undefined);
      setRefreshFailed(false);
      setQuoteConfirmation(undefined);
      setDocument(document ? selection : undefined);
      setCheckingPayment(Boolean(selection.paymentId));
      setView((current) => selection.paymentId && current.state === "payment" && current.result.payment.id === selection.paymentId
        ? current : !document && retained ? retained : { state: "loading" });
    }
    function rememberOrder(order: Extract<View, { state: "order" }> | undefined) {
      retainedOrderRef.current = order;
      setRetainedOrder(order);
    }
    const query = new URLSearchParams(selection.orderId ? { order: selection.orderId } : { page: String(selection.page) });
    if (!selection.orderId && selection.status) query.set("status", selection.status);
    if (selection.quote) {
      query.set("quote", selection.quote.id);
      query.set("quoteVersion", String(selection.quote.versionNo));
    }
    const readInvoice = selection.invoice && !background;
    const paymentId = background ? undefined : selection.paymentId;
    const errorMessage = selection.invoice ? invoiceUnavailable : selection.paymentId ? paymentUnavailable : unavailable;
    if (readInvoice) query.set("invoice", "summary");
    if (paymentId) query.set("payment", paymentId);
    async function request() {
      if (!background && document && !retained && selection.orderId) {
        const overview = await fetchOrderView(true, new URLSearchParams({ order: selection.orderId }), signal);
        if (!overview.ok) return overview;
        const result = guestOrderViewSchema.parse(await overview.json());
        signal.throwIfAborted();
        if (result.order.id !== selection.orderId) throw new Error(unavailable);
        rememberOrder({ state: "order", selection: orderSelection(selection), result });
      }
      return fetchOrderView(true, query, signal);
    }
    void request()
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => undefined);
        signal.throwIfAborted();
        if (response.status === 401) {
          lastSelection.current = firstPage;
          rememberOrder(undefined);
          setDocument(undefined);
          moveFocus.current = "heading";
          setRefreshFailed(false);
          setQuoteConfirmation(undefined);
          setView({ state: guestOrderFeedback.safeParse(payload).data?.verification === "pending" ? "otp" : "email" });
        } else if (!response.ok) {
          if (background && ![403, 404, 409, 410].includes(response.status)) setRefreshFailed(true);
          else {
            if ([403, 410].includes(response.status) || (background && response.status === 404)) {
              rememberOrder(undefined);
              setDocument(undefined);
            }
            setRefreshFailed(false);
            setView({ state: "error", selection, message: guestOrderFeedback.safeParse(payload).data?.error ?? errorMessage });
          }
          return;
        } else if (readInvoice) {
          const { orderId, invoice } = guestInvoiceViewSchema.parse(payload);
          if (orderId !== selection.orderId) throw new Error(invoiceUnavailable);
          setView({ state: "invoice", selection, result: invoice });
        } else if (paymentId) {
          const result = guestPaymentViewSchema.parse(payload);
          if (result.orderId !== selection.orderId || result.payment.id !== paymentId) throw new Error(paymentUnavailable);
          setView({ state: "payment", selection, result });
        } else if (selection.quote) {
          const result = accountFinalQuoteDetailSchema.parse(payload);
          if (!selection.orderId || result.quote.id !== selection.quote.id || result.quote.versionNo !== selection.quote.versionNo ||
              (result.confirmation && (result.confirmation.orderId !== selection.orderId || result.confirmation.quoteId !== selection.quote.id))) {
            throw new Error(unavailable);
          }
          const key = quoteAttemptKey("guest", selection.orderId, result.quote);
          if (getQuoteAttempt(key) && !result.confirmation && result.review) {
            quoteAttempted.current = true;
            setQuoteConfirmation({ state: "check", message: confirmationUncertain });
          } else {
            quoteAttempted.current = false;
            setQuoteAttempt(key);
            setQuoteConfirmation(undefined);
          }
          setView({ state: "quote", selection, result });
        } else if (selection.orderId) {
          const result = guestOrderViewSchema.parse(payload);
          if (result.order.id !== selection.orderId) throw new Error(unavailable);
          const parent = orderSelection(selection);
          const order = { state: "order", selection: parent, result } as const;
          rememberOrder(order);
          // Recheck access on focus without rereading private invoice or payment information.
          if ((selection.invoice && result.invoiceAvailable === true) ||
              (selection.paymentId && result.paymentsAvailable === true)) {
            setRefreshFailed(false);
            return;
          }
          lastSelection.current = parent;
          setDocument(undefined);
          setView(order);
        } else {
          const result = guestOrdersPageSchema.parse(payload);
          if (result.page !== selection.page) throw new Error(unavailable);
          if (returnTo) {
            if (navigate) navigate(returnTo, { replace: true });
            else router.replace(returnTo);
            return;
          }
          setView({ state: "list", result, status: selection.status });
        }
        setRefreshFailed(false);
      }).catch(() => {
        if (!signal.aborted) {
          if (background) setRefreshFailed(true);
          else setView({ state: "error", selection, message: errorMessage });
        }
      }).finally(() => {
        if (activeRequest.current === controller) {
          activeRequest.current = null;
          if (!background) setCheckingPayment(false);
        }
      });
  }, [navigate, returnTo, router]);

  useEffect(() => {
    const channel = openGuestOrderChannel();
    accessChannel.current = channel;
    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data !== guestOrderAccessChanged) return;
        retainedOrderRef.current = undefined;
        setRetainedOrder(undefined);
        load(initialSelection, false);
      };
    }
    load(initialSelection, false);
    return () => {
      activeRequest.current?.abort();
      writeRequest.current?.abort();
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
      if (!linked && !activeRequest.current && ["list", "order", "quote", "invoice", "payment"].includes(view.state)) {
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
        setAccessError(guestOrderFeedback.safeParse(payload).data?.error ?? "Guest order access could not be updated. Please try again.");
        return;
      }
      guestAccessSuccess.parse(payload);
      accessChannel.current?.postMessage(guestOrderAccessChanged);
      if (input.action === "confirm") {
        writeRequest.current = null;
        setAccessPending(undefined);
        load(initialSelection);
      }
      else {
        moveFocus.current = "heading";
        setQuoteConfirmation(undefined);
        setDocument(undefined);
        retainedOrderRef.current = undefined;
        setRetainedOrder(undefined);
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
    if (activeRequest.current || writeRequest.current || refreshFailed || quoteAttempted.current ||
      view.state !== "quote" || !view.result.review || view.result.confirmation) return;
    const input = finalQuoteConfirmationInput.safeParse({
      orderId: view.selection.orderId, quoteId: view.result.quote.id, quoteVersion: view.result.quote.versionNo,
      snapshot: view.result.review.snapshot, acknowledged: true,
    });
    if (!input.success) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    writeRequest.current = controller;
    quoteAttempted.current = true;
    const key = quoteAttemptKey("guest", input.data.orderId, view.result.quote);
    setQuoteAttempt(key, "confirm");
    setQuoteConfirmation({ state: "sending" });
    try {
      const response = await fetch(`${ordersPath}/confirmation`, {
        method: "POST", signal, cache: "no-store", credentials: "same-origin", redirect: "error",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) {
        if ([400, 401, 403, 404, 409].includes(response.status)) setQuoteAttempt(key);
        if ([401, 403, 404, 410].includes(response.status)) { writeRequest.current = null; load(view.selection); }
        else setQuoteConfirmation({ state: "check", message: guestOrderFeedback.safeParse(payload).data?.error ?? confirmationUncertain });
        return;
      }
      const { confirmation } = guestConfirmationResponse.parse(payload);
      if (confirmation.orderId !== input.data.orderId || confirmation.quoteId !== input.data.quoteId) throw new Error(confirmationUncertain);
      setQuoteAttempt(key);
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
  const overview = view.state === "order" ? view : documentSelection && retainedOrder?.result.order.id === documentSelection.orderId ? retainedOrder : undefined;
  const closeDocument = () => {
    if (!documentSelection) return;
    load(initialSelection.quote ? initialSelection : orderSelection(documentSelection), false);
  };
  const readingDocument = documentSelection?.quote ? documentSelection.quote : undefined;
  const documentContent = documentSelection && <>
    {view.state === "loading" && <OrderDocumentLoading transaction={Boolean(documentSelection.paymentId)} />}
    {view.state === "error" && <CustomerState title="Could not load these details" description={view.message} error>
      <button type="button" className={buttonClass} onClick={() => load(documentSelection)}>Retry</button>
    </CustomerState>}
    {(view.state === "quote" || view.state === "invoice" || view.state === "payment") &&
      <GuestOrderSubviews {...{ view, pending, checkingPayment, load, quoteConfirmation, confirmationFeedback, setQuoteConfirmation }}
        confirmQuote={() => void confirmQuote()} />}
  </>;
  const errorBack: false | "" | undefined | { label: string; selection: Selection } = view.state === "error" && view.selection.orderId && (
    view.selection.quote || isManualSubview(view.selection) ? { label: "Back to order", selection: orderSelection(view.selection) }
        : { label: "Back to orders", selection: { page: view.selection.page, status: view.selection.status } }
  );
  if (linked) return (
    <section className={`${panelClass} mt-6`}>
      <h2 ref={linkHeading} tabIndex={-1} className="text-lg font-semibold">Guest orders linked</h2>
      <p className="mt-2 text-sm">Open Account Orders to view these orders while signed in.</p>
      <Link href={initialOrderId ? `/orders?order=${initialOrderId}` : "/orders"} prefetch={false} className={`${buttonClass} mt-3`}>View account orders</Link>
    </section>
  );
  if (view.state === "loading" && !initialOrderId) return <GuestOrderVerificationLoading />;
  if (view.state === "email" || view.state === "otp") return <>
    <GuestOrderVerification step={view.state} heading={heading} pending={pending}
      accountHref={initialOrderId ? deliveryNoticeOrderHref(initialOrderId, deliveryNoticeId) : "/orders"}
      pendingMessage={accessPending === "request" ? "Sending code…" : accessPending === "confirm" ? "Verifying email…" : "Resetting verification…"}
      error={accessError} submit={submitVerification} reset={() => void updateAccess({ action: "clear" })}
      check={() => load(initialSelection)} />
    {view.state === "email" && <GuestOrderLink recoverOnly orderId={initialOrderId} done={onAccountLinked}
      panelClass={panelClass} buttonClass={buttonClass} />}
  </>;
  if (view.state === "list") return (
    <>
      {refreshFailed && <CustomerState title="Could not refresh orders" description={unavailable} error>
        <button type="button" className={buttonClass} onClick={() => load(lastSelection.current, false, true)}>Check orders again</button>
      </CustomerState>}
      {!view.result.orders.length && <GuestOrdersNavigation />}
      <OrderGallery guest initial={view.result} initialStatus={view.status} onAccessLost={() => load(initialSelection, false)} />
      <div className="mx-auto max-w-[1180px] space-y-4 px-4 py-8 sm:px-8">
        {accessPending === "clear" && <p role="status">Ending guest access…</p>}
        {accessError && <CustomerState title="Could not update guest access" description={accessError} error>
          <button type="button" className={buttonClass} disabled={pending} onClick={() => load(initialSelection)}>Check verification status</button>
        </CustomerState>}
        <OrderWriteBoundary stale={pending || refreshFailed}><GuestOrderLink recoverOnly={false} done={onAccountLinked}
          panelClass={panelClass} buttonClass={buttonClass} /></OrderWriteBoundary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/account/claims?view=guest" prefetch={false} className={buttonClass}>View guest claims</Link>
          <button type="button" disabled={pending} className={buttonClass} onClick={() => void updateAccess({ action: "clear" })}>End guest access</button>
        </div>
      </div>
    </>
  );
  return (
    <>
    {!initialOrderId && <GuestOrdersNavigation />}
    {!initialOrderId && <OrdersHeading guest />}
    <section className={"mt-2 space-y-4"} aria-busy={view.state === "loading" || pending}>
      {view.state === "loading" && !overview && <OrderDetailSkeleton back={<button type="button" onClick={() => backToOrderGallery(true)}><ArrowLeft size={16} aria-hidden /> Back to orders</button>} />}
      {accessPending && <p role="status">Ending guest access…</p>}
      {accessError && (
        <div className={panelClass}>
          <p role="alert" className="text-sm wrap-anywhere">{accessError}</p>
          <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => load(initialSelection)}>Check verification status</button>
        </div>
      )}
      {view.state === "error" && (!documentSelection || !overview) && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">{view.selection.orderId ? "Could not load this page" : "Could not load your orders"}</h2>
          <p role="alert" className="mt-2 text-sm wrap-anywhere">{view.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending} onClick={() => load(view.selection)}>Retry</button>
            {errorBack && <button type="button" className={buttonClass} disabled={pending}
              onClick={() => view.selection.quote ? closeOrderTask() :
                errorBack.selection.orderId ? load(errorBack.selection) : backToOrderGallery(true)}>{errorBack.label}</button>}
          </div>
        </div>
      )}
      {refreshFailed && <div role="status" className="border-l-2 border-ring-accent pl-3 text-sm">
        The latest order details could not be checked.
        <button type="button" className={buttonClass} onClick={() => load(lastSelection.current, false, true)}>Refresh order</button>
      </div>}
      <OrderWriteBoundary stale={refreshFailed}>
      {overview && (deliveryNoticeId ? <div className="space-y-4">
        <Link className={buttonClass} href={deliveryNoticeOrderHref(overview.result.order.id, undefined, true)}>Back to order</Link>
        <OrderDeliveryAppointment scope="guest" orderId={overview.result.order.id} noticeId={deliveryNoticeId}
          panelClass={panelClass} buttonClass={buttonClass} onGuestAccessExpired={() => load(overview.selection, false)} />
      </div> :
        <GuestOrderOverview result={overview.result} selection={overview.selection} {...{ pending, load, heading }}
          quoteReview={readingDocument && { quote: readingDocument, content: <OrderQuoteReview key={`${readingDocument.id}/${readingDocument.versionNo}`}
            quote={readingDocument} closeDisabled={pending}>{documentContent}</OrderQuoteReview> }}
          back={<button type="button" className={buttonClass} disabled={pending} onClick={() => backToOrderGallery(true)}><ArrowLeft size={16} aria-hidden /> Back to orders</button>} />)}
      {documentSelection && !readingDocument && <OrderDocumentDialog title={guestDocumentTitle(documentSelection)} close={closeDocument} closeDisabled={pending} transaction={Boolean(documentSelection.paymentId)}>
        {documentContent}
      </OrderDocumentDialog>}
      </OrderWriteBoundary>
      {(canEndAccess || overview) && <button type="button" disabled={pending} className={`${buttonClass} ${overview ? "rounded-full! ml-auto flex!" : ""}`} onClick={() => void updateAccess({ action: "clear" })}>End guest access</button>}
    </section>
    </>
  );
}
