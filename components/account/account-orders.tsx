"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountOrderOverview } from "./orders/account-order-overview";
import { OrderDeliveryAppointment } from "./order-delivery-appointment";
import { AccountOrderSubview } from "./orders/account-order-subview";
import { OrderDetailSkeleton } from "./orders/order-detail-layout";
import { AccountOrderTask, useOrderTask } from "./orders/order-task";
import { actionClass } from "./orders/account-order-records";
import { OrderGallery } from "@/components/account/orders/order-gallery";
import { OrderGalleryLoading, RingFolioLoading } from "@/components/account/orders/order-gallery-loading";
import { fetchOrderView, readOrderSnapshots } from "@/components/account/orders/order-gallery-client";
import { OrdersHeading } from "@/components/account/orders/order-gallery-controls";
import { backToOrderGallery, navigateAccountOrderSubview, writeGalleryQuery } from "@/components/account/orders/order-gallery-navigation";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { guestOrderSyncHref, guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { GuestOrderSyncLink } from "./guest-order-sync";
import { accountSignInHref } from "@/lib/account-destination";
import { deliveryNoticeOrderHref } from "@/lib/delivery-appointment";
import {
  accountOrderStatusHref, accountOrdersPageSchema, accountOrderViewSchema, accountPaymentViewSchema, accountRingHistorySchema, receiptSchema,
  type AccountOrdersPage, type AccountOrderView, type AccountOrderReceipt, type AccountPaymentView, type AccountRingHistory,
  type OrderStatusSelection as Selection,
} from "@/lib/account-orders";
import { defaultGalleryQuery } from "@/lib/orders/order-gallery-query";
import { validateAccountOrderPage } from "@/lib/orders/account-order-list-page";
import { OrderWriteBoundary } from "./orders/order-write-scope";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";
import { AccountCollectionState } from "./account-collection-state";
import { Button } from "@/components/ui/button";
import { orderProgressChanged, watchesOrderReview } from "@/lib/orders/order-status-invalidation";
import { useVisibleStatusCheck } from "./use-visible-status-check";

type View = { state: "loading" | "signed-out" } | { state: "list-issue"; issue: CollectionIssue } |
  { state: "error"; message: string; status?: number; code?: string } |
  { state: "list"; result: AccountOrdersPage } | { state: "order"; result: AccountOrderView } |
  { state: "receipt"; result: AccountOrderReceipt } | { state: "ring"; result: AccountRingHistory } |
  { state: "payment"; result: AccountPaymentView };

const panelClass = customerUi.panel;
const unavailable = "Orders are temporarily unavailable. Please try again.";
const receiptResponseSchema = z.object({ receipt: receiptSchema });
const errorSchema = z.object({ error: z.string(), code: z.string().optional() });
async function requestOrders(target: Selection, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams(target.orderId ? { order: target.orderId } : { page: String(target.page) });
  if (!target.orderId && target.status) query.set("status", target.status);
  if (target.transactionId) query.set("receipt", target.transactionId);
  if (target.paymentId) query.set("payment", target.paymentId);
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
  if (target.transactionId) return { state: "receipt", result: receiptResponseSchema.parse(payload).receipt };
  if (target.paymentId) {
    const result = accountPaymentViewSchema.parse(payload);
    if (result.order.id !== target.orderId || result.payment.id !== target.paymentId) throw new Error(unavailable);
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

export function AccountOrders({ soundwaveEnabled = false, guestOrdersEnabled = false, initialSelection, deliveryNoticeId }: {
  soundwaveEnabled?: boolean; guestOrdersEnabled?: boolean;
  initialSelection: Selection; deliveryNoticeId?: string;
}) {
  const [selection, setSelection] = useState(initialSelection);
  const task = useOrderTask();
  const [view, setView] = useState<View>({ state: "loading" });
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const watchedPayment = useRef<Selection | null>(null);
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

  const canWatchPayment = view.state === "payment" && view.result.canWatchStatus &&
    view.result.order.id === selection.orderId && view.result.payment.id === selection.paymentId;
  useEffect(() => {
    const { orderId, paymentId } = selection;
    if (!canWatchPayment || !orderId || !paymentId || watchedPayment.current === selection) return;
    watchedPayment.current = selection;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45_000)]);
    const query = new URLSearchParams({ order: orderId, payment: paymentId, paymentUpdate: "once" });
    void fetch(`/api/account/orders?${query}`, {
      cache: "no-store", credentials: "same-origin", mode: "same-origin", redirect: "error", signal,
    }).then(async (response) => {
      if (response.status === 200 && (await response.json()).refresh === true && !signal.aborted) load(selection, true);
    }).catch(() => {
      // Manual refresh remains available if the event or connection is lost.
    });
    return () => controller.abort();
  }, [canWatchPayment, load, selection]);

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

  if (view.state === "list") return <>
    <GuestOrderSyncLink returnTo="/order-status" />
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
  if (view.state === "loading" && !selection.orderId) return <OrderGalleryLoading />;

  return (
    <>
    {!initialSelection.orderId && <OrdersHeading />}
    <section className="mt-2" aria-busy={view.state === "loading"}>
      {view.state === "loading" && (selection.ringId && !selection.claim
        ? <RingFolioLoading back={backButton()} />
        : <OrderDetailSkeleton back={backButton()} account={!back.target.orderId} />)}
      {view.state === "signed-out" && <>
        <CustomerAccess titleRef={heading} title={selection.orderId ? "Open your order" : "Sign in to view your orders"}
          description="Sign in to view your order details, payments and delivery updates."
          href={accountSignInHref(selection.orderId && deliveryNoticeId
            ? deliveryNoticeOrderHref(selection.orderId, deliveryNoticeId) : accountOrderStatusHref(selection))} />
        {guestOrdersEnabled && deliveryNoticeId && selection.orderId &&
          <Link className={actionClass} href={deliveryNoticeOrderHref(selection.orderId, deliveryNoticeId, true)}>Verify a guest order</Link>}
      </>}
      {view.state === "list-issue" && <>
        <AccountCollectionState key={view.issue} titleRef={heading} collection="orders" issue={view.issue}
          returnTo="/order-status" retrying={retrying} onRetry={retryList} />
        {guestOrdersEnabled && view.issue === "signed-out" && <Link className={actionClass} href="/order-status?view=guest">Track a guest order</Link>}
      </>}
      {view.state === "error" && (
        <CustomerState titleRef={heading} title={selection.orderId ? "Could not load this page" : "Could not load your orders"} description={view.message} error>
            {view.code === guestOrderSyncRequired ? <Link className={actionClass} href={guestOrderSyncHref(accountOrderStatusHref(selection))}>Sync guest orders</Link>
              : <button type="button" className={actionClass} onClick={() => select({ ...selection })}>Retry</button>}
            {guestOrdersEnabled && deliveryNoticeId && selection.orderId && [401, 403, 404].includes(view.status ?? 0) &&
              <Link className={actionClass} href={deliveryNoticeOrderHref(selection.orderId, deliveryNoticeId, true)}>Verify a guest order</Link>}
            {selection.orderId && backButton()}
        </CustomerState>
      )}
      {refreshFailed && <div role="status" className="mb-3 border-l-2 border-ring-accent pl-3 text-sm">
        The latest order details could not be checked. Refresh before making changes.
        <button type="button" className={actionClass} onClick={() => load(selection, true)}>Refresh order</button>
      </div>}
      <OrderWriteBoundary stale={refreshFailed}>
      {view.state === "order" && (deliveryNoticeId ? <div className="space-y-4">
        <Link className={actionClass} href={deliveryNoticeOrderHref(view.result.order.id)}>Back to order</Link>
        <OrderDeliveryAppointment scope="account" orderId={view.result.order.id} noticeId={deliveryNoticeId}
          panelClass={panelClass} buttonClass={actionClass} />
      </div> : task ? <AccountOrderTask result={view.result} task={task} refresh={() => load(selection, true)} /> :
      <AccountOrderOverview result={view.result} back={backButton()} heading={heading}
        refresh={() => load(selection, true)} openRing={(ringId, claim) => select({ ...selection, ringId, claim })}
        openPayment={(paymentId) => select({ ...selection, paymentId })} openReceipt={(transactionId) => select({ ...selection, transactionId })}
        soundwaveEnabled={soundwaveEnabled} />)}
      {(view.state === "receipt" || view.state === "payment" || view.state === "ring") &&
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
