import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./cart.module.css";

export function GuestCartTransfer({ count, children }: { count: number; children: ReactNode }) {
  return <details className={styles.transfer}>
    <summary className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-customer-ink">
      <span>{count} {count === 1 ? "ring" : "rings"} saved on this device</span>
      <span className="ml-auto hidden font-normal text-customer-muted lg:inline">Review and move to your account</span>
      <ChevronDown aria-hidden size={16} className="ml-auto shrink-0 lg:ml-0" />
    </summary>
    <div className="px-3.5 pb-4">{children}</div>
  </details>;
}
