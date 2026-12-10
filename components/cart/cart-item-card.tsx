import type { ReactNode } from "react";
import { formatVND } from "@/lib/formatters";
import { Skeleton } from "@/components/ui/skeleton";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { RingMetadata } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

const row = "grid min-w-0 grid-cols-[2.75rem_4rem_minmax(0,1fr)] items-start gap-x-2 sm:grid-cols-[2.75rem_6rem_minmax(0,1fr)] sm:gap-x-4 xl:grid-cols-[2.75rem_6rem_minmax(0,1fr)_auto]";

export function CartItemCard({ name, preview, price, selected, onToggle, disableToggle, checkoutUnavailable, physical, services, actions, children }: {
  name: string; preview?: DesignPreviewDescriptor; price: number | null; selected: boolean; onToggle?: () => void;
  disableToggle?: boolean; checkoutUnavailable?: boolean; physical: string[]; services: string[]; actions: ReactNode; children?: ReactNode;
}) {
  return <article className={cn(row, "border-b border-customer-border/30 py-4 motion-safe:transition-colors motion-safe:duration-150 sm:py-6",
    selected && "bg-ring-accent/7")}>
    <label className="grid size-11 cursor-pointer place-items-center rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-customer-ink">
      <input type="checkbox" checked={selected} aria-label={`Select ${name}, ${physical[0]}, ${physical[1]}`}
        disabled={!onToggle || disableToggle} onChange={onToggle} className={customerUi.choice} />
    </label>
    <ConfiguredDesignThumbnail design={preview} className="w-full sm:row-span-3 xl:row-span-2" />
    <div className="min-w-0 pr-2">
      <h3 className="mb-1.5 font-serif text-[1.35rem] leading-tight font-medium wrap-anywhere sm:text-2xl">{name}</h3>
      <RingMetadata physical={physical} services={services} />
      {checkoutUnavailable && <p className="mt-1 text-sm text-customer-muted">Unavailable for checkout</p>}
    </div>
    <p className="col-start-3 mt-2 min-w-0 pr-2 text-sm font-semibold wrap-anywhere tabular-nums xl:col-start-4 xl:row-start-1 xl:mt-1 xl:text-right">
      {price === null ? "Estimate unavailable" : formatVND(price)}
    </p>
    <div className="col-[2/-1] mt-1 min-w-0 pr-2 sm:col-[3/-1]">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1">{actions}</div>
      {children}
    </div>
  </article>;
}

export function CartCardSkeleton() {
  return <div aria-hidden className={cn(row, "border-b border-customer-border/30 py-5")}>
    <div className="grid size-11 place-items-center"><Skeleton className="size-5" /></div>
    <Skeleton className="aspect-square" />
    <div className="grid min-h-18 content-start gap-2">
      <Skeleton className="h-6 w-40 max-w-full" />
      <Skeleton className="h-4 w-32 max-w-full" />
      <Skeleton className="mt-2 h-4 w-20 max-w-full" />
    </div>
  </div>;
}
