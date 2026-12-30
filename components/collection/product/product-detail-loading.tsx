import { Skeleton } from "@/components/ui/skeleton";
import styles from "./preset-product.module.css";

export function ProductDetailLoading() {
  return (
    <main className={styles.boutique} data-catalog-loading="piece" aria-busy="true">
      <span className="sr-only" role="status">Loading ring details…</span>
      <div className={`${styles.contentRail} ${styles.purchase}`} aria-hidden="true">
        <div className={`${styles.breadcrumb} min-h-11`}>
          <Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-24" />
        </div>
        <div className={styles.identityColumn}>
          <div className={`${styles.identity} grid gap-3`}>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-[clamp(2rem,3.05vw,3.08rem)] w-4/5" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <div className={styles.purchaseRail}>
          <div className={styles.mediaColumn}>
            <div className={styles.media}>
              <div className={styles.mediaFrame}><Skeleton className="size-full opacity-40" /></div>
              <div className={styles.mediaRail} data-fixed-modes="true">
                <div data-pdp-skeleton-spacer="" />
                <div className={styles.mediaModes}>
                  {[1, 2, 3].map((slot) => <Skeleton key={slot} className="h-11 w-full min-w-0 rounded-lg" />)}
                </div>
              </div>
            </div>
          </div>
          <div className={styles.shoppingBenefits}>
            {[1, 2, 3].map((slot) => <div key={slot} className="flex min-h-10 min-w-0 items-center gap-2">
              <Skeleton tone="inverse" className="size-4 shrink-0 rounded-full" /><Skeleton tone="inverse" className="h-3 w-20 max-w-full" />
            </div>)}
          </div>
          <div className={styles.purchaseSummary}>
            <div className={`${styles.purchaseFigures} grid gap-2`}>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-36" />
            </div>
            <div className={`${styles.actions} ${styles.ticketStub}`}>
              <Skeleton className="h-12 rounded-[9px]" />
              <Skeleton className="h-12 rounded-[9px]" />
            </div>
          </div>
        </div>
        <div className={styles.information}>
          <div className={`${styles.optionGroup} grid gap-4`}>
            <Skeleton className="h-7 w-48 max-w-full" />
            <Skeleton className="h-4 w-20" />
            <div className="flex flex-wrap gap-3">
              {[1, 2, 3, 4].map((slot) => <Skeleton key={slot} className="size-11 rounded-full" />)}
            </div>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
          <div className={`${styles.personalization} grid gap-3`}>
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </main>
  );
}
