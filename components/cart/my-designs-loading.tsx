import { Skeleton } from "@/components/ui/skeleton";
import styles from "./my-designs.module.css";

export function MyDesignsSkeleton() {
  return <div role="status" aria-busy="true">
    <span className="sr-only">Loading your designs…</span>
    <div className={styles.toolbar} aria-hidden>
      <div className="flex h-12 items-center gap-5">
        {[1, 2, 3].map((row) => <Skeleton key={row} className="h-3 w-20 max-w-[26%]" />)}
      </div>
      <div className={styles.tools}><Skeleton className="h-11 w-60 max-w-full" /><Skeleton className="h-11 w-20 shrink-0" /></div>
    </div>
    <div className={styles.loadingList} aria-hidden>
      <div className={styles.resultsHeading}><Skeleton className="h-4 w-28" /></div>
      <div className={styles.list}>
        {[1, 2, 3].map((row) => <div key={row} className={styles.row}>
          <div className={styles.rowOpen}>
            <Skeleton className="aspect-square w-full" />
            <div className="grid min-w-0 gap-3">
              <Skeleton className="h-5 w-full max-w-56" /><Skeleton className="h-3 w-32 max-w-full" />
            </div>
          </div>
          <Skeleton className={styles.loadingAction} />
        </div>)}
      </div>
    </div>
  </div>;
}
