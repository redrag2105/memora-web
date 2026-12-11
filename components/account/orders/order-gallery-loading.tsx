import { ArrowLeft, Search, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { orderTabs } from "@/lib/orders/order-customer-status";
import { AccountBreadcrumb, AccountPageShell } from "../account-page-shell";
import { OrdersHeading } from "./order-gallery-controls";
import { OrderJournalSkeleton } from "./order-journal-row";

export const folioFrame = "mx-auto max-w-4xl min-w-0";
export const folioHeader = "border-b border-customer-border/35 py-5";
export const ringFolioTabs = [["design", "Current design"], ["personalization", "Personalization"], ["history", "Version history"]] as const;

export function RingFolioLoading({ back }: { back?: ReactNode }) {
  return <div className={folioFrame} data-loading-region aria-busy="true">
    {back}
    <div className={folioHeader}>
      <p className="text-sm font-semibold text-customer-muted">Your design</p>
      <Skeleton className="mt-2 block h-11 w-3/4 max-w-xl sm:h-13" />
      <Skeleton className="mt-3 block h-4 w-56 max-w-full" />
    </div>
    <div className="mt-4 flex flex-wrap gap-x-5 pb-3 text-sm text-customer-muted" aria-hidden>
      {ringFolioTabs.map(([key, title]) => <span key={key}>{title}</span>)}
    </div>
    <div className="grid grid-cols-2 gap-4 pt-2" role="status">
      <span className="sr-only">Loading ring design and versions…</span>
      {["Material", "Ring size", "Personalization"].map((field) => <div key={field} className="grid gap-2 text-sm">
        <span>{field}</span><Skeleton className="h-4 w-32 max-w-full" />
      </div>)}
    </div>
  </div>;
}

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

export function OrdersRouteLoading({ guest = false, ringOrderId }: { guest?: boolean; ringOrderId?: string } = {}) {
  if (ringOrderId && !guest) return <AccountPageShell loading="Ring design" className="max-w-[1160px]">
    <RingFolioLoading back={<Button asChild variant="customer-tertiary" size="customer">
      <StorefrontLink href={`/order-status?order=${encodeURIComponent(ringOrderId)}`}><ArrowLeft aria-hidden size={16} /> Back to order</StorefrontLink>
    </Button>} />
  </AccountPageShell>;
  return <AccountPageShell loading="Orders">
    {guest ? <div aria-hidden className="min-h-11" /> : <AccountBreadcrumb current="My orders" />}
    <OrderGalleryLoading guest={guest} />
  </AccountPageShell>;
}
