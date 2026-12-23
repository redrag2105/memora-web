import type { ReactNode } from "react";
import { PriceAmount } from "@/components/ui/price-amount";
import { Skeleton } from "@/components/ui/skeleton";
import { customerUi } from "@/lib/ui/memora-tw";
import { RingMetadata } from "./cart-product";
import { CheckoutRingThumbnail } from "./checkout-summary";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

import styles from "./cart.module.css";

export function CartItemCard({ name, preview, price, selected, onToggle, disableToggle, checkoutUnavailable, physical, services, actions, children }: {
  name: string; preview?: DesignPreviewDescriptor; price: number | null; selected: boolean; onToggle?: () => void;
  disableToggle?: boolean; checkoutUnavailable?: boolean; physical: string[]; services: string[]; actions: ReactNode; children?: ReactNode;
}) {
  return <article className={styles.row} data-selected={selected ? "" : undefined}>
    <label className="grid size-11 cursor-pointer place-items-center rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-customer-ink">
      <input type="checkbox" checked={selected} aria-label={`Select ${[name, ...physical.slice(0, 2)].filter(Boolean).join(", ")}`}
        disabled={!onToggle || disableToggle} onChange={onToggle} className={customerUi.choice} />
    </label>
    <div className={styles.thumbnail}><CheckoutRingThumbnail design={preview} materialName={physical[0]} /></div>
    <div className={styles.details}>
      <h3 className={styles.ringName}>{name}</h3>
      <RingMetadata physical={physical} services={services} className={styles.itemMetadata} />
      {checkoutUnavailable && <p className="mt-1 text-sm text-customer-muted">Unavailable for checkout</p>}
    </div>
    <p className={styles.itemPrice}>
      {price === null || price <= 0 ? <span className="text-sm text-customer-muted">Estimate unavailable</span>
        : <><PriceAmount amount={price} variant="display" compactCurrency className={styles.itemPriceAmount} />
          <span className="mt-1 block text-xs text-customer-muted sm:text-[13px]">Item estimate</span></>}
    </p>
    <div className={styles.itemActions}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-1">{actions}</div>
      {children}
    </div>
  </article>;
}

export function CartCardSkeleton() {
  return <div aria-hidden className={styles.row}>
    <div className="grid size-11 place-items-center"><Skeleton className="size-5" /></div>
    <Skeleton className={styles.thumbnail + " aspect-square"} />
    <div className={styles.details + " grid min-h-18 content-start gap-2"}>
      <Skeleton className="h-6 w-40 max-w-full" />
      <Skeleton className="h-4 w-32 max-w-full" />
    </div>
    <Skeleton className={styles.itemPrice + " h-6 w-24 max-w-full"} />
    <Skeleton className={styles.itemActions + " h-8 w-36 max-w-full"} />
  </div>;
}
