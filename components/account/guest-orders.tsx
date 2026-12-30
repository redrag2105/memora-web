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
import { GuestOrderVerification, GuestOrderVerificationLoading } from "./orders/guest-order-verification";
import { guestAccessSuccess, guestOrderFeedback, guestOrderMessages, orderSelection,
  type AccessAction, type Selection, type View } from "./orders/guest-order-view";
import { OrderDetailSkeleton } from "./orders/order-detail-layout";
import { GuestOrderLink } from "@/components/account/guest-order-link";
import { buttonVariants } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { OrderGallery } from "@/components/account/orders/order-gallery";
import { CheckoutReturn } from "./orders/checkout-return";
import { belongsInOrders } from "@/lib/orders/mainflow";
import { fetchOrderView } from "@/components/account/orders/order-gallery-client";
import { OrderMessage, OrderRetry } from "./orders/order-access";
import access from "./orders/order-access.module.css";
import { backToOrderGallery } from "@/components/account/orders/order-gallery-navigation";
import { guestInvoiceViewSchema, guestOrderAccessChanged, guestOrdersPageSchema, guestOrderViewSchema, openGuestOrderChannel } from "@/lib/guest-orders";
import { guestPaymentViewSchema } from "@/lib/guest-payments";
import { OrderWriteBoundary } from "./orders/order-write-scope";

const ordersPath = "/api/guest/orders";
const firstPage = { page: 1 };
const panelClass = customerUi.panel;
const buttonClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const { unavailable, invoiceUnavailable, paymentUnavailable } = guestOrderMessages;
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
  const initialSelection = useMemo<Selection>(() => ({ ...firstPage, orderId: initialOrderId }), [initialOrderId]);
  const [view, setView] = useState<View>({ state: "loading" });
  const [documentSelection, setDocument] = useState<Selection>();
  const [retainedOrder, setRetainedOrder] = useState<Extract<View, { state: "order" }>>();
  const retainedOrderRef = useRef(retainedOrder);
  const [accessPending, setAccessPending] = useState<AccessAction["action"]>();
  const [accessError, setAccessError] = useState<string>();
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [linked, setLinked] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const writeRequest = useRef<AbortController | null>(null);
  const accessChannel = useRef<BroadcastChannel | null>(null);
  const lastSelection = useRef<Selection>(firstPage);
  const moveFocus = useRef<"heading" | "confirmation" | false>(false);
  const heading = useRef<HTMLHeadingElement>(null);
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
    const document = Boolean(isManualSubview(selection));
    const retained = retainedOrderRef.current?.result.order.id === selection.orderId ? retainedOrderRef.current : undefined;
    lastSelection.current = selection;
    moveFocus.current = document && focus === "heading" ? false : focus;
    if (!background) {
      setAccessPending(undefined);
      setAccessError(undefined);
      setRefreshFailed(false);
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
      moveFocus.current = false;
      heading.current?.focus();
    }
  }, [view]);


  useEffect(() => {
    const recheck = () => {
      if (!linked && !activeRequest.current && ["list", "order", "invoice", "payment"].includes(view.state)) {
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

  const auth = view.state === "email" || view.state === "otp";
  const canEndAccess = !auth && view.state !== "loading";
  const pending = accessPending !== undefined;
  const overview = view.state === "order" ? view : documentSelection && retainedOrder?.result.order.id === documentSelection.orderId ? retainedOrder : undefined;
  const closeDocument = () => {
    if (!documentSelection) return;
    load(orderSelection(documentSelection), false);
  };
  const documentContent = documentSelection && <>
    {view.state === "loading" && <OrderDocumentLoading transaction={Boolean(documentSelection.paymentId)} />}
    {view.state === "error" && <CustomerState title="Could not load these details" description={view.message} error>
      <button type="button" className={buttonClass} onClick={() => load(documentSelection)}>Retry</button>
    </CustomerState>}
    {(view.state === "invoice" || view.state === "payment") &&
      <GuestOrderSubviews orderNo={overview?.result.order.orderNo} {...{ view, pending, checkingPayment, load }} />}
  </>;
  const errorBack: false | "" | undefined | { label: string; selection: Selection } = view.state === "error" && view.selection.orderId && (
    isManualSubview(view.selection) ? { label: "Back to order", selection: orderSelection(view.selection) }
        : { label: "Back to orders", selection: { page: view.selection.page, status: view.selection.status } }
  );
  if (linked) return <OrderMessage scene="linked" guest heading={linkHeading} title={<>Orders <em>linked</em></>}
    description="Sign in to your account to see your guest purchases alongside your other orders.">
    <Link href={initialOrderId ? `/orders?order=${initialOrderId}` : "/orders"} prefetch={false}>View account orders</Link>
  </OrderMessage>;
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
  if (overview && !belongsInOrders(overview.result.order))
    return <CheckoutReturn guest checkout={overview.result.order.id} pending={overview.result.order.status === "AWAITING_P1"} />;
  const emptyList = view.state === "list" && !view.result.orders.length && view.result.page === 1 && !view.status;
  const endAccess = <button type="button" disabled={pending} className={access.utility} onClick={() => void updateAccess({ action: "clear" })}>
    {accessPending === "clear" ? "Ending guest access…" : emptyList ? "Use another email" : "End guest access"}
  </button>;
  const guestClaims = <Link href="/account/claims?view=guest" prefetch={false} className={access.utility}>View guest claims</Link>;
  if (view.state === "list") {
    return <>
      {refreshFailed && <CustomerState title="Could not refresh orders" description={unavailable} error>
        <button type="button" className={buttonClass} onClick={() => load(lastSelection.current, false, true)}>Check orders again</button>
      </CustomerState>}
      <OrderGallery guest initial={view.result} initialStatus={view.status} onAccessLost={() => load(initialSelection, false)}
        emptyFooter={emptyList && <>{guestClaims}{endAccess}</>} />
      {accessError && <CustomerState title="Could not update guest access" description={accessError} error>
        <button type="button" disabled={pending} onClick={() => load(initialSelection)}>Check verification status</button>
      </CustomerState>}
      {!emptyList && <div className={access.guestTools}>
        <OrderWriteBoundary stale={pending || refreshFailed}><GuestOrderLink recoverOnly={false} done={onAccountLinked}
          panelClass={access.guestLink} buttonClass={access.utility} /></OrderWriteBoundary>
        {guestClaims}{endAccess}
      </div>}
    </>;
  }
  if (view.state === "error" && !overview) return <OrderMessage guest detail={Boolean(view.selection.orderId)}
    scene="interrupted" heading={heading} title={view.selection.orderId ? <>Can’t open this <em>order</em></> : <>Orders <em>unavailable</em></>}
    description={accessError || view.message}
    footer={canEndAccess && endAccess}>
    <OrderRetry pending={pending} onClick={() => load(accessError ? initialSelection : view.selection)}>
      {accessError ? "Check verification status" : "Try again"}
    </OrderRetry>
    {errorBack ? <button type="button" disabled={pending} onClick={() =>
      errorBack.selection.orderId ? load(errorBack.selection) : backToOrderGallery(true)}>{errorBack.label}</button>
      : <Link href="/orders">View account orders</Link>}
  </OrderMessage>;
  return (
    <>
    <section className={"mt-2 space-y-4"} aria-busy={view.state === "loading" || pending}>
      {view.state === "loading" && !overview && <OrderDetailSkeleton back={<button type="button" onClick={() => backToOrderGallery(true)}><ArrowLeft size={16} aria-hidden /> Back to orders</button>} />}
      {accessPending && <p role="status">Ending guest access…</p>}
      {accessError && <CustomerState title="Could not update guest access" description={accessError} error>
        <button type="button" disabled={pending} onClick={() => load(initialSelection)}>Check verification status</button>
      </CustomerState>}
      {view.state === "error" && !documentSelection && <CustomerState titleRef={heading} title="Could not load this page" description={view.message} error>
        <button type="button" disabled={pending} onClick={() => load(view.selection)}>Retry</button>
        {errorBack && <button type="button" disabled={pending}
          onClick={() => errorBack.selection.orderId ? load(errorBack.selection) : backToOrderGallery(true)}>{errorBack.label}</button>}
      </CustomerState>}
      {refreshFailed && <CustomerState title="Updates paused" description="Refresh this order before making changes.">
        <button type="button" className={buttonClass} onClick={() => load(lastSelection.current, false, true)}>Refresh order</button>
      </CustomerState>}
      <OrderWriteBoundary stale={refreshFailed}>
      {overview && (deliveryNoticeId ? <div className="space-y-4">
        <Link className={buttonClass} href={deliveryNoticeOrderHref(overview.result.order.id, undefined, true)}>Back to order</Link>
        <OrderDeliveryAppointment scope="guest" orderId={overview.result.order.id} noticeId={deliveryNoticeId}
          panelClass={panelClass} buttonClass={buttonClass} onGuestAccessExpired={() => load(overview.selection, false)} />
      </div> :
        <GuestOrderOverview result={overview.result} selection={overview.selection} {...{ pending, load, heading }}
          back={<button type="button" className={buttonClass} disabled={pending} onClick={() => backToOrderGallery(true)}><ArrowLeft size={16} aria-hidden /> Back to orders</button>} />)}
      {documentSelection && <OrderDocumentDialog title={guestDocumentTitle(documentSelection)} close={closeDocument} closeDisabled={pending} transaction={Boolean(documentSelection.paymentId)}>
        {documentContent}
      </OrderDocumentDialog>}
      </OrderWriteBoundary>
      {(canEndAccess || overview) && <div className="flex justify-end">{endAccess}</div>}
    </section>
    </>
  );
}
