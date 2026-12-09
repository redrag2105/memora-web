import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

export function CustomerRouteLoading({ label }: { label: string }) {
  return <main className={customerUi.page} aria-busy="true" data-route-loading={label}>
    <div className={cn(customerUi.container, "pt-9 pb-16 sm:pt-12")}>
      <p className="sr-only" role="status">Loading {label}…</p>
      <div aria-hidden>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 h-12 w-64 max-w-full" />
        <div className="mt-8 grid gap-3 border-t border-customer-border/30 pt-6">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      </div>
    </div>
  </main>;
}

