"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { OrdersSignIn } from "./orders/order-access";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountOrderOverview } from "./orders/account-order-overview";
import { OrderDeliveryAppointment } from "./order-delivery-appointment";
import { AccountOrderSubview } from "./orders/account-order-subview";
import { OrderRingDetailsDialog, type ReadRingDetails } from "./orders/order-ring-details-dialog";
import { OrderTransaction } from "./orders/order-transaction";
import { OrderDocumentDialog, OrderDocumentLoading } from "./orders/order-document-frame";
import { OrderDetailSkeleton } from "./orders/order-detail-layout";
import { AccountOrderTask, useOrderTask } from "./orders/order-task";
import { actionClass } from "./orders/account-order-records";
import { OrderGallery } from "@/components/account/orders/order-gallery";
import { OrderGalleryLoading, RingFolioLoading } from "@/components/account/orders/order-gallery-loading";
import { fetchOrderView, readOrderSnapshots } from "@/components/account/orders/order-gallery-client";
import { OrderMessage, OrderRetry } from "./orders/order-access";
import { backToOrderGallery, navigateAccountOrderSubview, writeGalleryQuery } from "@/components/account/orders/order-gallery-navigation";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { guestOrderSyncHref, guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { GuestOrderSyncLink } from "./guest-order-sync";
import { accountSignInHref } from "@/lib/account-destination";
import { deliveryNoticeOrderHref } from "@/lib/delivery-appointment";
import {
  accountOrderStatusHref, accountOrdersPageSchema, accountOrderViewSchema, accountPaymentViewSchema, accountRingHistorySchema,
  type AccountOrdersPage, type AccountOrderView, type AccountPaymentView, type AccountRingHistory,
  type OrderStatusSelection as Selection,
} from "@/lib/account-orders";
import { defaultGalleryQuery } from "@/lib/orders/order-gallery-query";
import { validateAccountOrderPage } from "@/lib/orders/account-order-list-page";
import { OrderWriteBoundary } from "./orders/order-write-scope";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";

import { Button } from "@/components/ui/button";
import { orderProgressChanged, watchesOrderReview } from "@/lib/orders/order-status-invalidation";
import { useVisibleStatusCheck } from "./use-visible-status-check";

type View = { state: "loading" | "signed-out" } | { state: "list-issue"; issue: CollectionIssue } |
  { state: "error"; message: string; status?: number; code?: string } |
  { state: "list"; result: AccountOrdersPage } | { state: "order"; result: AccountOrderView } |
  { state: "ring"; result: AccountRingHistory } |
  { state: "payment"; result: AccountPaymentView };

const panelClass = customerUi.panel;
const unavailable = "Orders are temporarily unavailable. Please try again.";
const errorSchema = z.object({ error: z.string(), code: z.string().optional() });
async function requestOrders(target: Selection, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams(target.orderId ? { order: target.orderId } : { page: String(target.page) });
  if (!target.orderId && target.status) query.set("status", target.status);
  const paymentId = target.paymentId ?? target.transactionId;
  if (paymentId) query.set("payment", paymentId);
  if (target.ringId) query.set("ring", target.ringId);
  const response = await fetchOrderView(false, query, signal).catch((cause: unknown) => {
    if (target.orderId) throw cause;
    return undefined;
  });
  if (!response) return { state: "list-issue", issue: "network" };
  if (response.status === 401 && target.orderId) return { state: "signed-out" };
  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = errorSchema.safeParse(payload);
    if (!target.orderId) return { state: "list-issue", issue: readCollectionIssue(response.status, payload) };
    return { state: "error", message: error.success ? error.data.error : unavailable, status: response.status, code: error.data?.code };
  }
  if (paymentId) {
    const result = accountPaymentViewSchema.parse(payload);
    if (result.order.id !== target.orderId || result.payment.id !== paymentId) throw new Error(unavailable);
    return { state: "payment", result };
  }
  if (target.ringId) {
    const result = accountRingHistorySchema.parse(payload);
    if (result.order.id !== target.orderId || result.ring.id !== target.ringId) throw new Error(unavailable);
    return { state: "ring", result };
  }
  if (target.orderId) {
    const result = accountOrderViewSchema.parse(payload);
    if (result.order.id !== target.orderId) throw new Error(unavailable);
    return { state: "order", result };
  }
  try {
    return { state: "list", result: validateAccountOrderPage(accountOrdersPageSchema.parse(payload), target.page, target.status) };
  } catch {
    return { state: "list-issue", issue: "invalid" };
  }
}

const readRingDetails: ReadRingDetails = async (orderId, ringId, signal) => {
  const view = await requestOrders({ orderId, ringId, page: 1 }, signal);
  if (view.state === "ring") return { state: "ready", history: view.result };
  return { state: view.state === "signed-out" ? "signed-out" : "unavailable" };
};

function AccountDocumentRequest({ selection }: { selection: Selection }) {
  const [view, setView] = useState<View>({ state: "loading" });
  const [checking, setChecking] = useState(false);
  const request = useRef<AbortController | null>(null);
  const { orderId, page, status } = selection;
  const paymentId = selection.paymentId ?? selection.transactionId;

  const load = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setChecking(true);
    try {
      const next = await requestOrders({ orderId, paymentId, page, status }, signal);
      if (!signal.aborted) setView(next);
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (request.current === controller) {
        request.current = null;
        setChecking(false);
      }
    }
  }, [orderId, paymentId, page, status]);

  useEffect(() => {
    void load();
    return () => { request.current?.abort(); request.current = null; };
  }, [load]);

  const canWatch = view.state === "payment" && view.result.canWatchStatus && view.result.payment.id === paymentId;
  useEffect(() => {
    if (!canWatch || !orderId || !paymentId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45_000)]);
    const query = new URLSearchParams({ order: orderId, payment: paymentId, paymentUpdate: "once" });
    void fetch(`/api/account/orders?${query}`, {
      cache: "no-store", credentials: "same-origin", mode: "same-origin", redirect: "error", signal,
    }).then(async (response) => {
      if (response.ok && (await response.json()).refresh === true && !signal.aborted) void load();
    }).catch(() => {
      // The document can still be refreshed manually after an interrupted connection.
    });
    return () => controller.abort();
  }, [canWatch, load, orderId, paymentId]);

  if (view.state === "loading") return <OrderDocumentLoading transaction />;
  if (view.state === "signed-out") return <CustomerAccess title="Sign in again" description="Sign in to open this document."
    href={accountSignInHref(accountOrderStatusHref(selection))} />;
  if (view.state === "payment") return <OrderTransaction orderId={view.result.order.id} payment={view.result.payment}
    canResume={view.result.canResumePayOs} refresh={load} refreshing={checking} />;
  return <CustomerState title="Could not load this document" description={view.state === "error" ? view.message : unavailable} error>
    <button type="button" className={actionClass} disabled={checking} onClick={load}>{checking ? "Checking…" : "Retry"}</button>
  </CustomerState>;
}

export function AccountOrders({ soundwaveEnabled = false, guestOrdersEnabled = false, initialSelection, deliveryNoticeId, paymentId, transactionId }: {
  soundwaveEnabled?: boolean; guestOrdersEnabled?: boolean;
  initialSelection: Selection; deliveryNoticeId?: string;
  paymentId?: string; transactionId?: string;
}) {
  const [selection, setSelection] = useState(initialSelection);
  const task = useOrderTask();
  const [view, setView] = useState<View>({ state: "loading" });
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [ringDetailsId, setRingDetailsId] = useState<string>();
  const activeRequest = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const requestedRingId = initialSelection.ringId;
  const ringSwitch = view.state === "ring" && requestedRingId && requestedRingId !== view.result.ring.id ? requestedRingId : undefined;
  const watchReview = view.state === "order" && watchesOrderReview(view.result.order.status);

  const load = useCallback(async (target: Selection, background = false) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    return requestOrders(target, controller.signal).then(
      (next) => {
        const retain = background && (next.state === "list-issue" ? !isCollectionAccessIssue(next.issue) :
          next.state === "error" && ![401, 403, 404, 409, 410].includes(next.status ?? 0));
        if (controller.signal.aborted) return;
        setRefreshFailed(retain);
        if (!retain) setView((previous) => ((previous.state === "list" && next.state === "list") ||
          (previous.state === "order" && next.state === "order")) &&
          JSON.stringify(previous.result) === JSON.stringify(next.result) ? previous : next);
        return retain ? undefined : next;
      },
      () => {
        if (controller.signal.aborted) return;
        if (background) setRefreshFailed(true);
        else setView({ state: "error", message: unavailable });
      },
    ).finally(() => { if (activeRequest.current === controller) activeRequest.current = null; });
  }, []);

  useEffect(() => {
    if (requestedRingId) setSelection((current) => current.ringId === requestedRingId ? current : { ...current, ringId: requestedRingId });
  }, [requestedRingId]);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useVisibleStatusCheck(selection.orderId ?? "", Boolean(selection.orderId && watchReview), async () => {
    if (!selection.orderId || activeRequest.current || view.state !== "order") return;
    const current = view.result;
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      const [snapshot] = await readOrderSnapshots(selection.orderId, controller.signal);
      if (!snapshot || snapshot.id !== current.order.id || controller.signal.aborted) return;
      const ringChanged = snapshot.rings.some((ring) => {
        const before = current.rings.find(({ id }) => id === ring.id);
        return !before || ring.currentVersionId !== before.currentVersionId ||
          (ring.review && (ring.review.status !== before.review?.status || ring.review.customerConfirmedAt !== before.review?.customerConfirmedAt));
      });
      if (snapshot.status !== current.order.status || ringChanged) await load(selection, true);
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }, { delay: 30_000, interval: 45_000, maximum: 60_000 });

  useEffect(() => {
    function recheck() {
      if (activeRequest.current) return;
      if (view.state === "list") void load(selection, view.result.orders.length > 0);
      else if (["order", "ring", "payment", "receipt"].includes(view.state)) void load(selection, true);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== accountSessionChanged) return;
      activeRequest.current?.abort();
      setRefreshFailed(false);
      setRetrying(false);
      setView({ state: "loading" });
      setSelection({ page: 1 });
      writeGalleryQuery(defaultGalleryQuery, false, true);
    }
    function onOrderProgress() {
      if (watchReview && !document.hidden) recheck();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setRefreshFailed(false);
        setView({ state: "loading" });
        load(selection);
      }
    }
    const channel = getAccountSessionChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener("focus", recheck);
    window.addEventListener(orderProgressChanged, onOrderProgress);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener("focus", recheck);
      window.removeEventListener(orderProgressChanged, onOrderProgress);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load, selection, view, watchReview]);

  useEffect(() => {
    if (view.state !== "loading" && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus({ preventScroll: true });
    }
  }, [view]);

  function select(target: Selection) {
    if (ringSwitch && target.ringId && target.orderId === selection.orderId && !target.claim) {
      if (target.ringId !== requestedRingId) navigateAccountOrderSubview(target);
      return;
    }
    if (target.orderId === selection.orderId && target.orderId &&
      (target.ringId !== selection.ringId || target.paymentId !== selection.paymentId ||
        target.transactionId !== selection.transactionId || target.claim !== selection.claim)) {
      activeRequest.current?.abort();
      navigateAccountOrderSubview(target);
      return;
    }
    activeRequest.current?.abort();
    moveFocus.current = true;
    setRefreshFailed(false);
    setView({ state: "loading" });
    setSelection(target);
  }

  const hasDocument = Boolean(paymentId || transactionId);
  const closeDocument = () => navigateAccountOrderSubview({ ...selection, ringId: undefined, paymentId: undefined, transactionId: undefined });
  const orderView = view.state === "order" ? view.result : undefined;
  const ringDetails = !hasDocument && !deliveryNoticeId && orderView?.rings.find(({ id }) => id === ringDetailsId);
  const orderHref = accountOrderStatusHref({ ...selection, paymentId, transactionId });
  const returnToOrder = selection.orderId && task
    ? `${orderHref}&${new URLSearchParams({ task: "quote", quote: task.id, quoteVersion: String(task.versionNo) })}` : orderHref;

  async function retryList() {
    if (activeRequest.current) return;
    setRetrying(true);
    try { await load(selection, view.state === "list"); }
    finally { setRetrying(false); }
  }

  const listSelection = { page: selection.page, status: selection.status };
  const back: { text: string; target: Selection } = selection.transactionId || selection.paymentId || selection.ringId
    ? { text: "Back to order", target: { ...listSelection, orderId: selection.orderId } }
    : { text: "Back to orders", target: listSelection };
  const backButton = () => (
    <button type="button" className={actionClass} onClick={() => {
      if (back.target.orderId || !initialSelection.orderId) select(back.target);
      else backToOrderGallery(false);
    }}>
      <ArrowLeft size={16} aria-hidden /> {back.text}
    </button>
  );

  if (view.state === "signed-out" || (view.state === "list-issue" && view.issue === "signed-out")) {
    const id = selection.orderId;
    return <OrdersSignIn heading={heading} detail={Boolean(id)}
      signInHref={accountSignInHref(id && deliveryNoticeId ? deliveryNoticeOrderHref(id, deliveryNoticeId) : returnToOrder)}
      guestHref={guestOrdersEnabled ? (id ? deliveryNoticeOrderHref(id, deliveryNoticeId, true) : "/orders?view=guest") : undefined} />;
  }
  const guestLink = guestOrdersEnabled && <Link href="/orders?view=guest">Track a guest order</Link>;
  if (view.state === "list-issue") {
    if (view.issue === "guest-sync") return <OrderMessage scene="linked" heading={heading}
      title={<>Bring your orders <em>together</em></>}
      description="Review your guest purchases and choose whether to link them to this account.">
      <Link href={guestOrderSyncHref("/orders")}>Review guest orders</Link>{guestLink}
    </OrderMessage>;
    if (view.issue === "identity") return <OrderMessage scene="access" heading={heading}
      title={<>Check your <em>account</em></>}
      description="We couldn’t find your customer record. Sign out and back in, then check again.">
      <Link href="/profile">Open my account</Link>
      <button type="button" disabled={retrying} onClick={retryList}>Check access again</button>
    </OrderMessage>;
    if (view.issue === "forbidden") return <OrderMessage scene="access" heading={heading}
      title={<>Orders are <em>private</em></>}
      description="This account can’t view these orders. Check which account you used at checkout.">
      <Link href="/profile">Open my account</Link>{guestLink}
    </OrderMessage>;
    const offline = view.issue === "network";
    return <OrderMessage scene="interrupted" heading={heading}
      title={offline ? <>Connection <em>lost</em></> : <>Orders <em>unavailable</em></>}
      description={offline ? "Check your internet connection, then try again." : "We couldn’t load your orders. Give it a moment and try again."}>
      <OrderRetry pending={retrying} onClick={retryList} />{guestLink}
    </OrderMessage>;
  }
  if (view.state === "error") return <OrderMessage scene="interrupted" heading={heading} detail={Boolean(selection.orderId)}
    title={selection.orderId ? <>Can’t open this <em>order</em></> : <>Orders <em>unavailable</em></>} description={view.message}>
    {view.code === guestOrderSyncRequired ? <Link href={guestOrderSyncHref(accountOrderStatusHref(selection))}>Sync guest orders</Link>
      : <OrderRetry onClick={() => select({ ...selection })} />}
    {guestOrdersEnabled && deliveryNoticeId && selection.orderId && [401, 403, 404].includes(view.status ?? 0) &&
      <Link href={deliveryNoticeOrderHref(selection.orderId, deliveryNoticeId, true)}>Verify a guest order</Link>}
    {selection.orderId ? backButton() : guestLink}
  </OrderMessage>;
  if (view.state === "list") return <>
    <GuestOrderSyncLink returnTo="/orders" />
    {refreshFailed && <CustomerState title="Could not refresh orders" description={unavailable} error>
      <Button type="button" variant="customer-secondary" size="customer" pending={retrying}
        pendingLabel="Checking…" onClick={retryList}>Check orders again</Button>
    </CustomerState>}
    <OrderGallery initial={view.result} initialStatus={selection.status} guestOrdersEnabled={guestOrdersEnabled}
      onAccessLost={(issue) => {
        activeRequest.current?.abort();
        moveFocus.current = true;
        setRefreshFailed(false);
        setView({ state: "list-issue", issue });
      }} />
  </>;
  if (view.state === "loading" && !selection.orderId) return <OrderGalleryLoading trackGuest={guestOrdersEnabled} />;

  return (
    <>
    <section className="mt-2" aria-busy={view.state === "loading"}>
      {view.state === "loading" && (selection.ringId && !selection.claim
        ? <RingFolioLoading back={backButton()} />
        : <OrderDetailSkeleton back={backButton()} />)}
      {refreshFailed && <CustomerState title="Updates paused" description="Refresh this order before making changes.">
        <button type="button" className={actionClass} onClick={() => load(selection, true)}>Refresh order</button>
      </CustomerState>}
      <OrderWriteBoundary stale={refreshFailed}>
      {orderView && (deliveryNoticeId ? <div className="space-y-4">
        <Link className={actionClass} href={deliveryNoticeOrderHref(orderView.order.id)}>Back to order</Link>
        <OrderDeliveryAppointment scope="account" orderId={orderView.order.id} noticeId={deliveryNoticeId}
          panelClass={panelClass} buttonClass={actionClass} />
      </div> : <AccountOrderOverview result={orderView} back={backButton()} heading={heading}
        refresh={() => load(selection, true)} openRingDetails={setRingDetailsId} openRingClaim={(ringId) => select({ ...selection, ringId, claim: true })}
        openPayment={(paymentId) => navigateAccountOrderSubview({ ...selection, paymentId })}
        quoteReview={task && { quote: task, content: <AccountOrderTask key={`${task.id}/${task.versionNo}`} result={orderView}
          task={task} refresh={() => load(selection, true)} /> }}
        soundwaveEnabled={soundwaveEnabled} />)}
      {orderView && ringDetails && <OrderRingDetailsDialog key={ringDetails.id} orderId={orderView.order.id}
        ring={ringDetails} read={readRingDetails} close={() => setRingDetailsId(undefined)} />}
      {hasDocument && (view.state === "loading" || orderView) && <OrderDocumentDialog title="Transaction details" close={closeDocument} transaction>
        {orderView ? <AccountDocumentRequest key={paymentId ?? transactionId} selection={{ ...selection, paymentId, transactionId }} /> : <OrderDocumentLoading transaction />}
      </OrderDocumentDialog>}
      {view.state === "ring" &&
        <AccountOrderSubview view={view} selection={selection} select={select} back={backButton()} heading={heading} pendingRingId={ringSwitch}
          refresh={async () => {
            const next = await load(selection, true);
            return next?.state === "ring" ? next.result : undefined;
          }} />}
      </OrderWriteBoundary>
    </section>
    </>
  );
}
