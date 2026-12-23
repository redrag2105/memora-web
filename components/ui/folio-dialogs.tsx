"use client";

import { useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { Button } from "./button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from "./dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
} from "./alert-dialog";
import { FolioBillItems, FolioBillTotals } from "./folio";
import { MemoraBrandLogo } from "./memora-brand-logo";
import { formatDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import styles from "./folio.module.css";

type DialogState = Pick<ComponentProps<typeof Dialog>, "open" | "onOpenChange"> & {
  trigger?: ReactElement;
  pending?: boolean;
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
};

type OperationalProps = DialogState & {
  title: string;
  description: string;
  children: ReactNode;
  actions?: ReactNode;
  document?: boolean;
  receipt?: boolean;
};

function useFolioDialogState(open: DialogState["open"], onOpenChange: DialogState["onOpenChange"], pending?: boolean) {
  const [localOpen, setLocalOpen] = useState(false);
  return {
    open: open ?? localOpen,
    onOpenChange(next: boolean) {
      if (!next && pending) return;
      if (open === undefined) setLocalOpen(next);
      onOpenChange?.(next);
    },
  };
}

export function OperationalDialog({ trigger, open, onOpenChange, pending, title, description,
  children, actions, document, receipt, onCloseAutoFocus }: OperationalProps) {
  const state = useFolioDialogState(open, onOpenChange, pending);
  return <Dialog {...state}>
    {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
    <DialogContent appearance="folio" folioDocument={document} className={receipt ? styles.receiptDialog : undefined}
      showCloseButton={!pending} aria-busy={pending || undefined}
      onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}
      onPointerDownOutside={(event) => { if (pending) event.preventDefault(); }}
      onCloseAutoFocus={onCloseAutoFocus}>
      <div className={styles.dialogHeader}>
        {receipt && <MemoraBrandLogo variant="ocean" size="sm" />}
        <DialogTitle className={styles.dialogTitle}>{title}</DialogTitle>
        <DialogDescription className={styles.description}>{description}</DialogDescription>
      </div>
      {children && <div className={styles.body} tabIndex={receipt ? 0 : undefined} role={receipt ? "region" : undefined}
        aria-label={receipt ? "Document details" : undefined}>{children}</div>}
      {actions && <div className={cn(styles.footer, styles.actions)}>{actions}</div>}
    </DialogContent>
  </Dialog>;
}

export function FolioBillDialog({ trigger, title, document, ...products }: Omit<ComponentProps<typeof FolioBillItems>, "compact" | "productDisclosure"> & {
  trigger: ReactElement; title: string; document: ComponentProps<typeof FolioBillTotals>["document"];
}) {
  const issued = document.kind === "issued-receipt" ? document : undefined;
  const description = document.kind === "checkout-preview" || document.kind === "cart-estimate" && document.preview
    ? "Development pricing preview. These amounts do not create a real charge."
    : document.kind === "cart-estimate" ? "Estimated merchandise prices. Delivery is calculated at checkout."
    : issued ? "Record of your confirmed payment."
    : "Review the items and amounts recorded for this document.";
  return <OperationalDialog title={title} description={description}
    trigger={trigger} document receipt actions={<div className={styles.receiptActions}>
      <FolioBillTotals document={document} />
      <DialogClose asChild><Button variant="customer-secondary" size="customer" className="justify-self-end">Close bill</Button></DialogClose>
    </div>}>
    {issued || products.items.length > 0 ? <>
      {issued && <dl className={styles.issuedReference}>
        <div className={styles.line}><dt>Receipt number</dt><dd>{issued.receiptReference}</dd></div>
        <div className={styles.line}><dt>Order reference</dt><dd>{issued.orderReference}</dd></div>
        {issued.issuedAt && <div className={styles.line}><dt>Issued</dt><dd><time dateTime={issued.issuedAt}>{formatDateTime(issued.issuedAt)}</time></dd></div>}
      </dl>}
      {products.items.length > 0 && <FolioBillItems {...products} />}
    </> : null}
  </OperationalDialog>;
}

export function BrandedAcknowledgement({ trigger, open, onOpenChange, onCloseAutoFocus, title, description, status, reference, actions }: DialogState & {
  title: string; description: string; status: string; reference?: string; actions?: ReactNode;
}) {
  return <OperationalDialog {...{ trigger, open, onOpenChange, onCloseAutoFocus, title, description, actions }} document>
    <MemoraBrandLogo variant="ocean" size="sm" />
    <dl className={cn(styles.totals, "mt-4")}>
      <div className={styles.line}><dt>Status</dt><dd>{status}</dd></div>
      {reference && <div className={styles.line}><dt>Reference</dt><dd>{reference}</dd></div>}
    </dl>
  </OperationalDialog>;
}

export function StandardConfirmation({ trigger, open, onOpenChange, pending, onCloseAutoFocus, title, description,
  cancelLabel, confirmLabel, destructive, onConfirm }: DialogState & {
  title: string; description: string; cancelLabel: string; confirmLabel: string;
  destructive?: boolean; onConfirm: () => void;
}) {
  const state = useFolioDialogState(open, onOpenChange, pending);
  return <AlertDialog {...state}>
    {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
    <AlertDialogContent appearance="folio" aria-busy={pending || undefined} onCloseAutoFocus={onCloseAutoFocus}
      onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}>
      <div className={styles.dialogHeader}>
        <AlertDialogTitle className={styles.dialogTitle}>{title}</AlertDialogTitle>
      </div>
      <div className={styles.body}>
        <AlertDialogDescription className={styles.description}>{description}</AlertDialogDescription>
      </div>
      <div className={cn(styles.footer, styles.actions)}>
        <AlertDialogCancel variant={destructive ? "customer-primary" : "customer-secondary"} disabled={pending}>{cancelLabel}</AlertDialogCancel>
        <Button variant={destructive ? "customer-danger-link" : "customer-primary"} size="customer"
          disabled={pending} onClick={() => { onConfirm(); if (open === undefined) state.onOpenChange(false); }}>{confirmLabel}</Button>
      </div>
    </AlertDialogContent>
  </AlertDialog>;
}
