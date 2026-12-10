import { Skeleton } from "@/components/ui/skeleton";
import { AccountBreadcrumb, AccountPageShell } from "../account-page-shell";
import { OrdersHeading } from "./order-gallery-controls";
import { OrderJournalSkeleton } from "./order-journal-row";

export function OrderGalleryLoading({ guest = false }: { guest?: boolean } = {}) {
  return <>
    <OrdersHeading guest={guest} search={<Skeleton className="h-11 w-full rounded-full sm:w-78" />} />
    <div aria-hidden className="h-[94px] border-y border-customer-border/25 sm:h-[50px]" />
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
