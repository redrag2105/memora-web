"use client";

import { belongsInOrders, depositCartHref } from "@/lib/orders/mainflow";
import { orderHistoryPageLimit } from "@/lib/orders/order-history";
import { useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { AccountOrdersPage, OrderListStatus } from "@/lib/account-orders";
import type { CollectionIssue } from "@/lib/customer-collection";
import { defaultGalleryQuery, readGalleryQuery } from "@/lib/orders/order-gallery-query";
import { OrderMessage, OrderRetry } from "./order-access";
import { OrderGalleryLoading } from "./order-gallery-loading";
import { useOrderGalleryData } from "./order-gallery-client";
import { useOrdersLocation } from "./order-gallery-navigation";
import { OrdersTheatre } from "./orders-theatre";

type GalleryProps = {
  guest?: boolean; guestOrdersEnabled?: boolean; initial: AccountOrdersPage; initialStatus?: OrderListStatus;
  onAccessLost: (issue: CollectionIssue) => void;
  emptyFooter?: ReactNode;
};

export function OrderGallery({ guest = false, guestOrdersEnabled = false, initial, initialStatus, onAccessLost, emptyFooter }: GalleryProps) {
  // An empty filtered or out-of-range page does not mean this customer has no orders.
  // Recover the first unfiltered page and let the theatre apply the URL filters.
  const location = useOrdersLocation();
  const [paged, setPaged] = useState(initial.totalPages > orderHistoryPageLimit);
  const [page, setPage] = useState(() => paged ? readGalleryQuery(new URLSearchParams(location)).page : 1);
  const data = useOrderGalleryData(guest, initial, initialStatus, { ...defaultGalleryQuery, page }, onAccessLost,
    !paged && initial.totalPages > 1);
  const source = data.history ?? data.page?.orders ?? [];
  const orders = source.filter(belongsInOrders);
  const pending = source.some(row => row.status === "AWAITING_P1" && !row.depositVerified);
  const alternate = guest ? <Link href="/orders">View account orders</Link>
    : guestOrdersEnabled && <Link href="/orders?view=guest">Track a guest order</Link>;
  if (data.state === "loading") return <OrderGalleryLoading guest={guest} trackGuest={guestOrdersEnabled} />;
  if (!data.page) return <OrderMessage guest={guest} scene="interrupted" title={<>Orders <em>unavailable</em></>}
    description={data.issue === "network" ? "Check your connection and try again." : "We couldn’t load your orders. Please try again in a moment."}>
    <OrderRetry onClick={data.retry} pending={data.retrying} />
    {!paged && initial.totalPages > 1 && <button onClick={() => setPaged(true)}>Browse by page</button>}{alternate}
  </OrderMessage>;
  const totalPages = data.history ? 1 : data.page.totalPages;
  if (!orders.length && totalPages > 1) return <OrderMessage scene="empty" guest={guest} title={<>No paid orders <em>here</em></>}
    description="Check another page for purchases with a confirmed deposit.">
    {pending && <Link href={depositCartHref(guest)}>View pending deposits</Link>}
    {page < totalPages && <button onClick={() => setPage(page + 1)}>Next page</button>}
    {page > 1 && <button onClick={() => setPage(page - 1)}>Previous page</button>}
  </OrderMessage>;
  if (!orders.length) return <div data-empty-account-orders={!guest ? "" : undefined}>
    <OrderMessage guest={guest} footer={emptyFooter} scene="empty" title={pending ? <>Awaiting <em>deposit</em></> : guest ? <>No guest orders <em>yet</em></> : <>Your first <em>ring</em></>}
      description={pending ? "Your checkout is saved in the shopping bag. Your rings will appear here once your deposit is confirmed." : guest ? "We couldn’t find any guest purchases for the email you verified. If you signed in at checkout, check your account orders."
        : "You’ll be able to follow your rings here once your deposit is confirmed."}>
      {pending && <Link href={depositCartHref(guest)}>View pending deposits</Link>}
      {guest && alternate}
      <Link href="/collection">Explore collection{!guest && <span><ArrowUpRight size={20} aria-hidden /></span>}</Link>
      {!guest && alternate}
    </OrderMessage>
  </div>;
  return <OrdersTheatre guest={guest} initial={{ ...data.page, orders, totalPages, total: totalPages > 1 ? undefined : orders.length }}
    onPage={setPage} hasDeposits={pending} trackGuest={guestOrdersEnabled} onAccessLost={onAccessLost} />;
}
