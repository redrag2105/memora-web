import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { orderTabs } from "@/lib/orders/order-customer-status";
import { AccountBreadcrumb, AccountPageShell } from "../account-page-shell";
import { OrdersHeading } from "./order-gallery-controls";
import { OrderJournalSkeleton } from "./order-journal-row";

export function OrderGalleryLoading({ guest = false }: { guest?: boolean } = {}) {
  return <>
    <OrdersHeading guest={guest} search={<div className="relative w-full sm:w-78">
      <Search aria-hidden size={17} className="pointer-events-none absolute top-3.5 left-4 text-customer-muted" />
      <Input type="search" appearance="customer" disabled aria-label="Search by order number" placeholder="Search by order number"
        className="rounded-full border-customer-border/45 bg-customer-surface pl-11 text-sm" />
    </div>} />
    <div className="grid min-w-0 border-y border-customer-border/25 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
      <div className="flex min-h-12 min-w-0 items-center gap-5 overflow-x-auto px-1 text-sm text-customer-muted sm:gap-7">
        {orderTabs.map(([id, label]) => <span key={id} className="shrink-0">{label}</span>)}
      </div>
      <Button type="button" disabled variant="customer-tertiary" size="customer" className="justify-self-end px-2 no-underline">
        <SlidersHorizontal size={16} aria-hidden />Filter &amp; sort
      </Button>
    </div>
    <span role="status" className="sr-only">Loading orders…</span>
    <div aria-busy="true"><OrderJournalSkeleton /></div>
  </>;
}

export function OrdersRouteLoading({ guest = false }: { guest?: boolean } = {}) {
  return <AccountPageShell loading="Orders">
    {guest ? <div aria-hidden className="min-h-11" /> : <AccountBreadcrumb current="My orders" />}
    <OrderGalleryLoading guest={guest} />
  </AccountPageShell>;
}
