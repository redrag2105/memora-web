"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { orderListLimit, type AccountOrdersPage, type OrderListStatus } from "@/lib/account-orders";
import { orderTabs } from "@/lib/orders/order-customer-status";
import { defaultGalleryQuery, galleryHref, needsOrderHistory, readGalleryQuery, type GalleryQuery } from "@/lib/orders/order-gallery-query";
import { orderHistoryPageLimit, orderPageTotal } from "@/lib/orders/order-history";
import { OrderJournalRow, OrderJournalSkeleton } from "./order-journal-row";
import { OrderFilterPopover, OrderPagination, OrdersHeading, OrderSearch } from "./order-gallery-controls";
import { OrderStatusTabs } from "./order-status-tabs";
import { useOrderGalleryData } from "./order-gallery-client";
import { currentGalleryQuery, openGalleryOrder, useOrdersLocation, writeGalleryQuery } from "./order-gallery-navigation";

function EmptyOrders({ query, clear }: { query: GalleryQuery; clear: () => void }) {
  if (query.q || query.dates !== "all") {
    return <CustomerState title="No matching orders" description="Try another order number or adjust your filters.">
      <Button type="button" variant="customer-secondary" size="customer" onClick={clear}>Clear filters</Button>
    </CustomerState>;
  }
  if (query.tab !== "all") {
    const tab = orderTabs.find(([value]) => value === query.tab)?.[1].toLowerCase() ?? "";
    return <CustomerState title={query.tab === "progress" ? "No orders in progress yet" : `No ${tab} orders yet`}>
      <Button type="button" variant="customer-tertiary" size="customer" onClick={clear}>View all orders</Button>
    </CustomerState>;
  }
  return <CustomerState title="Your orders will appear here" description="Explore the collection to find a ring to make your own.">
    <Button asChild variant="customer-secondary" size="customer"><Link href="/collection">Explore collection</Link></Button>
  </CustomerState>;
}

export function OrderGalleryLoading({ guest = false }: { guest?: boolean } = {}) {
  return <>
    <OrdersHeading guest={guest} search={<Skeleton className="h-11 w-full rounded-full sm:w-78" />} />
    <div aria-hidden className="h-[94px] border-y border-customer-border/25 sm:h-[50px]" />
    <span role="status" className="sr-only">Loading orders…</span>
    <div aria-busy="true"><OrderJournalSkeleton /></div>
  </>;
}

export function OrderGallery({ guest = false, initial, initialStatus, onAccessLost }: {
  guest?: boolean; initial: AccountOrdersPage; initialStatus?: OrderListStatus; onAccessLost: () => void;
}) {
  const query = readGalleryQuery(new URLSearchParams(useOrdersLocation()));
  const { page, state, knownPages, pendingCount, retry } = useOrderGalleryData(guest, initial, initialStatus, query, onAccessLost);
  const results = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  const animated = useRef<string | undefined>(undefined);
  const [searchReset, setSearchReset] = useState(0);
  const total = page && orderPageTotal(page);
  const maximumPage = page ? Math.min(page.page, Math.max(1, page.totalPages)) : undefined;
  const count = page?.orders.length ?? 0;
  const offset = (query.page - 1) * orderListLimit;
  const countText = !count ? "" : needsOrderHistory(query) && total !== undefined
    ? `${total} matching ${total === 1 ? "order" : "orders"}`
    : total !== undefined ? `Showing ${offset + 1}–${offset + count} of ${total} ${total === 1 ? "order" : "orders"}`
    : `Showing ${count} ${count === 1 ? "order" : "orders"}`;
  const key = galleryHref(query, guest);
  const ready = Boolean(page && maximumPage === query.page);
  const busy = state === "loading" || Boolean(page && !ready);

  useEffect(() => {
    if (maximumPage !== undefined && maximumPage !== query.page && galleryHref(currentGalleryQuery(), guest) === key) {
      writeGalleryQuery({ ...currentGalleryQuery(), page: maximumPage }, guest, true);
    }
  }, [guest, key, maximumPage, query.page]);

  useLayoutEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const { ordersScroll, ordersFocus } = window.history.state ?? {};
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
    if (!ready || !content || animated.current === key || prefersReducedMotion()) return;
    animated.current = key;
    gsap.fromTo(content, { opacity: 0.82, y: 5 }, {
      opacity: 1, y: 0, duration: 0.2, ease: "power2.out", overwrite: true, clearProps: "opacity,transform",
    });
  }, { scope: results, dependencies: [key, ready], revertOnUpdate: true });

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
    <>
      <OrdersHeading guest={guest} search={<OrderSearch value={query.q} reset={searchReset} onSearch={(q) => change({ q }, true)} />} />
      <div className="grid min-w-0 border-y border-customer-border/25 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
        <OrderStatusTabs value={query.tab} onChange={(tab) => change({ tab })} />
        <OrderFilterPopover query={query} apply={(filters) => change(filters)} />
      </div>
      <span role="status" className="sr-only">{busy ? "Loading orders…" : ""}</span>
      <div aria-busy={busy} className="scroll-mt-24">
        <div ref={results}>
          {busy && <OrderJournalSkeleton count={pendingCount || 6} />}
          {state === "limited" && <CustomerState title="Could not search the full order history"
            description={`We can search up to ${orderHistoryPageLimit * orderListLimit} orders when the history is available. Retry or clear filters to browse by page.`}>
            <Button type="button" variant="customer-secondary" size="customer" onClick={retry}>Retry</Button>
            <Button type="button" variant="customer-tertiary" size="customer" onClick={clear}>Clear filters</Button>
          </CustomerState>}
          {state === "error" && <CustomerState title="Could not load your orders"
            description={needsOrderHistory(query) ? "We could not check your full order history. Try again to refresh the results." : "Please try again."} error>
            <Button type="button" variant="customer-secondary" size="customer" onClick={retry}>Retry</Button>
          </CustomerState>}
          {ready && page && (count ? (
            <ul aria-label={guest ? "Guest orders" : "Account orders"}>
              {page.orders.map((order) => <OrderJournalRow key={order.id} order={order} href={galleryHref(query, guest, order.id)}
                open={() => openGalleryOrder(query, guest, order.id)} />)}
            </ul>
          ) : <EmptyOrders query={query} clear={clear} />)}
        </div>
        {(Boolean(countText) || (knownPages ?? 0) > 1 || (busy && pendingCount > 0)) && (
          <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p aria-live="polite" className="text-sm text-customer-muted tabular-nums">{busy ? "Updating orders…" : countText}</p>
            <OrderPagination page={query.page} total={knownPages ?? 0} select={paginate} />
          </div>
        )}
      </div>
    </>
  );
}
