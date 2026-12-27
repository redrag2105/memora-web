import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./order-exhibition.module.css";

export function OrderFolio({ guest, trackGuest, scene, tools, filters, children }: {
  guest?: boolean; trackGuest?: boolean; scene?: ReactNode; tools?: ReactNode; filters?: ReactNode; children: ReactNode;
}) {
  return <section className={styles.folio} aria-labelledby="orders-folio-title">
    <header className={styles.masthead}>
      <div className={styles.titleLine}>
        <h1 id="orders-folio-title">{guest ? "Guest " : "Your "}<em>orders</em></h1>
        {trackGuest && <StorefrontLink className={styles.guestLink} href="/orders?view=guest" prefetch={false}>
          Track a guest order <ArrowUpRight aria-hidden size={15} />
        </StorefrontLink>}
      </div>
      {scene}
      {(tools || filters) && <div className={styles.controls}>{tools}{filters}</div>}
    </header>
    <div id="order-archive" className={styles.index} tabIndex={-1}>{children}</div>
  </section>;
}
