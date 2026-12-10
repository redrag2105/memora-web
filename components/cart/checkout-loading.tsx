import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutFrame } from "./checkout-frame";

export function CheckoutLoading() {
  return <CheckoutFrame loading>
    <p role="status" className="sr-only">Preparing checkout…</p>
    <div aria-hidden className="grid gap-4 border-t border-customer-border/35 pt-4">
      <Skeleton className="h-6 w-35" />
      <div className="grid gap-2 sm:grid-cols-2">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
      </div>
      <div className="grid gap-3 border-t border-customer-border/25 pt-4">
        <Skeleton className="h-5 w-30" />
        <Skeleton className="h-12 rounded-(--radius-action)" />
      </div>
    </div>
  </CheckoutFrame>;
}
