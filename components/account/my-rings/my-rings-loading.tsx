import { Skeleton } from "@/components/ui/skeleton";
import { CustomerRouteLoading } from "@/components/ui/customer-route-loading";
import { myRingsTitle } from "@/lib/my-rings-location";
import styles from "./my-rings-theatre.module.css";

export function MyRingsLoading({ detail = false }: { detail?: boolean }) {
  if (detail) return <CustomerRouteLoading label="Ring details" />;
  return <main className={styles.theatre} aria-busy="true" data-route-loading={myRingsTitle}>
    <header className={styles.top}><h1>{myRingsTitle}</h1></header>
    <p role="status" className="sr-only">Loading your rings…</p>
    <div className={styles.stage} aria-hidden="true">
      <div className={`${styles.identity} grid gap-4`}>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-5 w-3/5" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-11 w-32 rounded-full" />
          <Skeleton className="h-11 w-28 rounded-full" />
        </div>
      </div>
      <div className={styles.artwork}>
        <Skeleton className="aspect-square w-[min(70%,16rem)] rounded-full" />
      </div>
    </div>
  </main>;
}
