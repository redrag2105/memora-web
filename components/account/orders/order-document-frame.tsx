"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { actionClass } from "./order-actions";
import styles from "./order-folio.module.css";

export function OrderDocumentDialog({ title, close, closeDisabled, transaction, className, children }: {
  title: string; close: () => void; closeDisabled?: boolean; transaction?: boolean; className?: string; children: ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousTitle = useRef(title);
  const accent = title.lastIndexOf(" ") + 1;
  useEffect(() => {
    if (previousTitle.current !== title) {
      heading.current?.closest('[role="dialog"]')?.scrollTo({ top: 0, behavior: "instant" });
      heading.current?.focus({ preventScroll: true });
      previousTitle.current = title;
    }
  }, [title]);
  return <Dialog open onOpenChange={(open) => { if (!open && !closeDisabled) close(); }}>
    <DialogContent appearance="customer" showCloseButton={!closeDisabled} className={cn(styles.documentDialog, className)}
      aria-describedby={undefined} data-order-document-overlay="" data-transaction-dialog={transaction ? "" : undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        heading.current?.focus({ preventScroll: true });
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        const trigger = opener.current;
        if (trigger?.isConnected && trigger !== document.body && !trigger.matches(":disabled")) trigger.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>("[data-order-detail] h1")?.focus({ preventScroll: true });
      }}
      onInteractOutside={(event) => event.preventDefault()}
      onEscapeKeyDown={(event) => { if (closeDisabled) event.preventDefault(); }}>
      <svg className={styles.documentSilk} aria-hidden viewBox="0 0 400 100" preserveAspectRatio="none">
        {Array.from({length: 17}, (_, i) =>
          <path key={i} d={`M0 ${75 - i * 3} C130 ${-85 + i * 9} 220 ${170 - i * 6} 400 ${12 + i * 3}`} />
        )}
      </svg>
      <DialogTitle className={styles.documentTitle} ref={heading} tabIndex={-1}>
        {title.slice(0, accent)}<em>{title.slice(accent)}</em>
      </DialogTitle>
      {children}
    </DialogContent>
  </Dialog>;
}

export function OrderDocumentFrame({ orderNo, back, backLabel, backDisabled, children }: {
  orderNo?: string; back?: () => void; backLabel?: string; backDisabled?: boolean; children: ReactNode;
}) {
  return <div className={styles.document}>
    {(orderNo || (back && backLabel)) && <div className={styles.documentHeader}>
      {orderNo && <p className={styles.orderReference}>Order {orderNo}</p>}
      {back && backLabel && <button type="button" className={cn(actionClass, "-ml-2")} disabled={backDisabled} onClick={back}>
        <ArrowLeft aria-hidden size={16} /> {backLabel}
      </button>}
    </div>}
    <div className={styles.documentBody}>{children}</div>
  </div>;
}

export function OrderDocumentLoading({ transaction = false }: { transaction?: boolean } = {}) {
  if (transaction) return <div className="grid gap-4" role="status">
    <span className="sr-only">Loading transaction…</span>
    <Skeleton className="h-24 w-full rounded-xl sm:h-32" />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => <div key={item} className="grid gap-2">
        <Skeleton className="h-3 w-14 rounded-sm" />
        <Skeleton className="h-4 w-full max-w-32 rounded-sm" />
      </div>)}
    </div>
  </div>;
  return <div className="grid min-w-0 gap-3" role="status">
    <span className="sr-only">Loading order document…</span>
    <Skeleton className="h-16 w-full rounded-lg" />
    <Skeleton className="h-4 w-1/2" />
    <Skeleton className="h-4 w-2/3" />
  </div>;
}

export function DocumentAmount({ caption, amount }: { caption: string; amount: string }) {
  return <dl className={styles.documentAmount}>
    <div><dt>{caption}</dt>
      <dd className="tabular-nums">{amount}</dd></div>
  </dl>;
}
