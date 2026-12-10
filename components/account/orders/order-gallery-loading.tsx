import { Skeleton } from "@/components/ui/skeleton";
import { customerUi } from "@/lib/ui/memora-tw";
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

export function OrdersRouteLoading() {
  return <main className={customerUi.page} data-route-loading="Orders">
    <div className={`${customerUi.container} max-w-[1160px] pt-12 pb-16`}><OrderGalleryLoading /></div>
  </main>;
}
