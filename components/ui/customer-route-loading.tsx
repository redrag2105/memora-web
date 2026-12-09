import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function CustomerRouteLoading({ label }: { label: string }) {
  return <main className={customerUi.page} aria-busy="true" data-route-loading={label}>
    <div className={cn(customerUi.container, "pt-9 pb-16 sm:pt-12")}>
      <p className="sr-only" role="status">Loading {label}…</p>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className="h-4 w-24 rounded bg-customer-disabled" />
        <div className="mt-6 h-12 w-64 max-w-full rounded bg-customer-disabled" />
        <div className="mt-8 grid gap-3 border-t border-customer-border/30 pt-6">
          <div className="h-14 rounded-lg bg-customer-disabled" />
          <div className="h-14 rounded-lg bg-customer-disabled" />
        </div>
      </div>
    </div>
  </main>;
}

