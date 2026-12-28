"use client";

import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { AccountOrdersPage, OrderListStatus } from "@/lib/account-orders";
import type { CollectionIssue } from "@/lib/customer-collection";
import { defaultGalleryQuery } from "@/lib/orders/order-gallery-query";
import { OrderMessage, OrderRetry } from "./order-access";
import { OrderGalleryLoading } from "./order-gallery-loading";
import { useOrderGalleryData } from "./order-gallery-client";
import { OrdersTheatre } from "./orders-theatre";

type GalleryProps = {
  guest?: boolean; guestOrdersEnabled?: boolean; initial: AccountOrdersPage; initialStatus?: OrderListStatus;
  onAccessLost: (issue: CollectionIssue) => void;
  emptyFooter?: ReactNode;
};

export function OrderGallery({ guest = false, guestOrdersEnabled = false, initial, initialStatus, onAccessLost, emptyFooter }: GalleryProps) {
  // An empty filtered or out-of-range page does not mean this customer has no orders.
  // Recover the first unfiltered page and let the theatre apply the URL filters.
  const data = useOrderGalleryData(guest, initial, initialStatus, defaultGalleryQuery, onAccessLost);
  const alternate = guest ? <Link href="/orders">View account orders</Link>
    : guestOrdersEnabled && <Link href="/orders?view=guest">Track a guest order</Link>;
  if (data.state === "loading") return <OrderGalleryLoading guest={guest} trackGuest={guestOrdersEnabled} />;
  if (!data.page) return <OrderMessage guest={guest} scene="interrupted" title={<>Orders <em>unavailable</em></>}
    description={data.issue === "network" ? "Check your connection and try again." : "We couldn’t load your orders. Please try again in a moment."}>
    <OrderRetry onClick={data.retry} pending={data.retrying} />{alternate}
  </OrderMessage>;
  if (!data.page.orders.length) return <div data-empty-account-orders={!guest ? "" : undefined}>
    <OrderMessage guest={guest} footer={emptyFooter} scene="empty" title={guest ? <>No guest orders <em>yet</em></> : <>Your first <em>ring</em></>}
      description={guest ? "We couldn’t find any guest purchases for the email you verified. If you signed in at checkout, check your account orders."
        : "You haven’t placed an order with this account yet. Once you do, you’ll be able to follow your ring from here."}>
      {guest && alternate}
      <Link href="/collection">Explore collection{!guest && <span><ArrowUpRight size={20} aria-hidden /></span>}</Link>
      {!guest && alternate}
    </OrderMessage>
  </div>;
  return <OrdersTheatre guest={guest} initial={data.page} trackGuest={guestOrdersEnabled} onAccessLost={onAccessLost} />;
}
