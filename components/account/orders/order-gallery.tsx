"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { orderListLimit, type AccountOrdersPage, type OrderListStatus } from "@/lib/account-orders";
import type { CollectionIssue } from "@/lib/customer-collection";
import { defaultGalleryQuery, galleryHref, needsOrderHistory, readGalleryQuery, type GalleryQuery } from "@/lib/orders/order-gallery-query";
import { orderHistoryPageLimit, orderPageTotal } from "@/lib/orders/order-history";
import { OrderJournalRow, OrderJournalSkeleton } from "./order-journal-row";
import { OrderFilterPopover, OrderPagination, OrderSearch } from "./order-gallery-controls";
import { OrderFolio } from "./order-exhibition";
import { OrderStatusTabs } from "./order-status-tabs";
import { useGuestOrderArtwork, useOrderGalleryData } from "./order-gallery-client";
import { clearOrderGalleryReturn, currentGalleryQuery, openGalleryOrder, readOrderGalleryReturn, useOrdersLocation, writeGalleryQuery } from "./order-gallery-navigation";
import styles from "./order-gallery.module.css";
import { OrdersTheatre } from "./orders-theatre";

function EmptyOrders({ query, clear, firstTime, guest }: {
  query: GalleryQuery; clear: () => void; firstTime: boolean; guest: boolean;
}) {
  if (!firstTime) {
    return <CustomerState appearance="compact" title="No matching orders." description="Try another order number or adjust your filters.">
      <Button type="button" variant="customer-secondary" size="customer" onClick={clear}>
        {query.tab !== "all" && !needsOrderHistory({ ...query, tab: "all" }) ? "View all orders" : "Clear filters"}
      </Button>
    </CustomerState>;
  }
  return <CustomerState appearance="story" artwork="ring" title={guest ? "No guest orders yet." : "Your story starts here."}
    description={guest ? "There are no orders for the email you verified."
      : "You haven't placed any orders yet. Discover a ring to make uniquely yours."}>
    <Button asChild variant="editorial-midnight" size="customer">
      <Link href="/collection">Explore collection</Link>
    </Button>
  </CustomerState>;
}

export function OrderGallery({ guest = false, guestOrdersEnabled = false, initial, initialStatus, onAccessLost }: {
  guest?: boolean; guestOrdersEnabled?: boolean; initial: AccountOrdersPage; initialStatus?: OrderListStatus;
  onAccessLost: (issue: CollectionIssue) => void;
}) {
  if (initial.orders.length) return <OrdersTheatre guest={guest} initial={initial} trackGuest={guestOrdersEnabled} onAccessLost={onAccessLost} />;
  const ledger = <OrderLedger {...{guest, initial, initialStatus, onAccessLost, guestOrdersEnabled}} />;
  return guest ? ledger : <div className="mx-auto max-w-[1180px] px-4 sm:px-8">{ledger}</div>;
}

function OrderLedger({guest = false, initial, initialStatus, onAccessLost, guestOrdersEnabled}: Parameters<typeof OrderGallery>[0]) {
  const query = readGalleryQuery(new URLSearchParams(useOrdersLocation()));
  const { page, state, issue, knownPages, pendingCount, retry, retrying, stale } =
    useOrderGalleryData(guest, initial, initialStatus, query, onAccessLost);
  const results = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  const animated = useRef<string | undefined>(undefined);
  const [searchReset, setSearchReset] = useState(0);
  const total = page && orderPageTotal(page);
  const maximumPage = page ? Math.min(page.page, Math.max(1, page.totalPages)) : undefined;
  const count = page?.orders.length ?? 0;
  const offset = (query.page - 1) * orderListLimit;
  const visibleRange = count === 1 ? String(offset + 1) : `${offset + 1}–${offset + count}`;
  const countText = !count ? "" : needsOrderHistory(query) && total !== undefined
    ? `${total} matching ${total === 1 ? "order" : "orders"}`
    : total !== undefined ? `Showing ${visibleRange} of ${total} ${total === 1 ? "order" : "orders"}`
    : `Showing ${count} ${count === 1 ? "order" : "orders"}`;
  const key = galleryHref(query, guest);
  const ready = Boolean(page && maximumPage === query.page);
  const busy = state === "loading" || Boolean(page && !ready);
  const { artwork, loading: loadingArtwork } = useGuestOrderArtwork(guest && ready ? page : undefined);
  const firstTime = ready && !count && query.page === 1 && query.tab === "all" && !needsOrderHistory(query);
  useEffect(() => {
    if (maximumPage !== undefined && maximumPage !== query.page && galleryHref(currentGalleryQuery(), guest) === key) {
      writeGalleryQuery({ ...currentGalleryQuery(), page: maximumPage }, guest, true);
    }
  }, [guest, key, maximumPage, query.page]);

  useLayoutEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const { ordersScroll, ordersFocus } = readOrderGalleryReturn() ?? {};
    clearOrderGalleryReturn();
    if (typeof ordersScroll === "number") {
      animated.current = key;
      window.scrollTo({ top: ordersScroll, behavior: "instant" });
    }
    if (typeof ordersFocus === "string") {
      const target = results.current?.querySelector<HTMLAnchorElement>(`[data-order-id="${CSS.escape(ordersFocus)}"]`);
      target?.focus({ preventScroll: true });
    }
  }, [key, ready]);

  useGSAP(() => {
    const content = results.current;
    if (!ready || !count || !content || animated.current === key || prefersReducedMotion()) return;
    animated.current = key;
    if (content.closest("[data-route-content]")?.getAnimations().some(({ playState }) => playState === "running")) return;
    gsap.fromTo(content, { opacity: 0.82, y: 5 }, {
      opacity: 1, y: 0, duration: 0.2, ease: "power2.out", overwrite: true, clearProps: "opacity,transform",
    });
  }, { scope: results, dependencies: [key, ready, count], revertOnUpdate: true });

  function change(update: Partial<GalleryQuery>, replace = false) {
    const current = currentGalleryQuery();
    if (Object.entries(update).every(([field, value]) => current[field as keyof GalleryQuery] === value)) return;
    writeGalleryQuery({ ...current, page: 1, ...update }, guest, replace);
  }
  const clear = () => {
    setSearchReset((previous) => previous + 1);
    writeGalleryQuery(defaultGalleryQuery, guest);
  };
  function paginate(next: number) {
    if (next === query.page) return;
    change({ page: next });
    results.current?.parentElement?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  return (
    <OrderFolio guest={guest} trackGuest={!guest && guestOrdersEnabled}
      tools={!firstTime && <div className={styles.toolbar}>
        <OrderSearch value={query.q} reset={searchReset} onSearch={(q) => change({ q }, true)} />
        <OrderFilterPopover query={query} apply={(filters) => change(filters)} />
      </div>}
      filters={!firstTime && <div className={styles.tabs}><OrderStatusTabs value={query.tab} onChange={(tab) => change({ tab })} /></div>}>
      <span role="status" className="sr-only">{busy ? "Loading orders…" : ""}</span>
      <div aria-busy={busy || retrying} className="scroll-mt-24">
        {stale && <CustomerState title="Could not refresh orders" description="Showing the last orders we could verify." error>
          <Button type="button" variant="customer-secondary" size="customer" pending={retrying}
            pendingLabel="Checking…" onClick={retry}>Try again</Button>
        </CustomerState>}
        <div ref={results} data-empty-account-orders={firstTime && !guest ? "" : undefined}>
          {busy && <div data-loading-region><OrderJournalSkeleton count={pendingCount || 3} /></div>}
          {state === "limited" && <CustomerState title="Could not search the full order history"
            description={`We can search up to ${orderHistoryPageLimit * orderListLimit} orders when the history is available. Retry or clear filters to browse by page.`}>
            <Button type="button" variant="customer-secondary" size="customer" pending={retrying}
              pendingLabel="Checking…" onClick={retry}>Retry</Button>
            <Button type="button" variant="customer-tertiary" size="customer" onClick={clear}>Clear filters</Button>
          </CustomerState>}
          {state === "error" && <CustomerState appearance="compact" title="We couldn't load your orders."
            description={issue === "network" ? "Check your connection and try again."
              : needsOrderHistory(query) ? "We couldn't check your full order history. Please try again." : "Please try again in a moment."} error>
            <Button type="button" variant="customer-secondary" size="customer" pending={retrying}
              pendingLabel="Checking…" onClick={retry}>Try again</Button>
          </CustomerState>}
          {ready && page && (count ? (
            <ul aria-label={guest ? "Guest orders" : "Account orders"} className={styles.ledger}>
              {page.orders.map((order) => <OrderJournalRow key={order.id} order={order}
                guestArtwork={artwork?.get(order.id.toLowerCase())?.rings} pending={loadingArtwork}
                href={galleryHref(query, guest, order.id)}
                open={() => openGalleryOrder(query, guest, order.id)} />)}
            </ul>
          ) : <EmptyOrders query={query} clear={clear} firstTime={firstTime} guest={guest} />)}
        </div>
        {(Boolean(countText) || (knownPages ?? 0) > 1 || (busy && pendingCount > 0)) && (
          <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p aria-live="polite" className="text-sm text-customer-muted tabular-nums">{busy ? "Updating orders…" : countText}</p>
            <OrderPagination page={query.page} total={knownPages ?? 0} select={paginate} />
          </div>
        )}
      </div>
    </OrderFolio>
  );
}
