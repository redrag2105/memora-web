"use client";

import { useRef, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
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
import styles from "./folio.module.css";

type DialogState = Pick<ComponentProps<typeof Dialog>, "open" | "onOpenChange"> & {
  trigger?: ReactElement;
  pending?: boolean;
  atelierMotion?: boolean;
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
  onOpenAutoFocus?: ComponentProps<typeof DialogContent>["onOpenAutoFocus"];
};

type OperationalProps = DialogState & {
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  document?: boolean;
  branded?: boolean;
  dismissible?: boolean;
  size?: ComponentProps<typeof DialogContent>["salonSize"];
  titleRef?: Ref<HTMLHeadingElement>;
  contentClassName?: string;
  overlayClassName?: string;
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

export function OperationalDialog({ trigger, open, onOpenChange, pending, title, description, dismissible = true,
  children, actions, document, branded, size, titleRef, contentClassName, overlayClassName, onCloseAutoFocus, onOpenAutoFocus, atelierMotion }: OperationalProps) {
  const state = useFolioDialogState(open, onOpenChange, pending);
  const opener = useRef<HTMLElement>(null);
  return <Dialog {...state}>
    {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
    <DialogContent appearance="private-salon" overlayClassName={overlayClassName} folioDocument={document} salonSize={size} atelierMotion={atelierMotion} className={contentClassName}
      showCloseButton={dismissible && !pending} aria-busy={pending || undefined}
      onOpenAutoFocus={(event) => {
        const active = window.document.activeElement;
        opener.current = active instanceof HTMLElement ? active : null;
        onOpenAutoFocus?.(event);
      }}
      onEscapeKeyDown={(event) => { if (pending || !dismissible) event.preventDefault(); }}
      onPointerDownOutside={(event) => { if (pending || !dismissible) event.preventDefault(); }}
      onCloseAutoFocus={(event) => {
        onCloseAutoFocus?.(event);
        if (!trigger && !event.defaultPrevented && opener.current?.isConnected) {
          event.preventDefault();
          opener.current.focus({ preventScroll: true });
        }
      }}>
      <div className={styles.dialogHeader} data-folio-section="header">
        {branded && <MemoraBrandLogo variant="ocean" className={styles.dialogSignature} />}
        <DialogTitle ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={styles.dialogTitle}>{title}</DialogTitle>
        <DialogDescription className={styles.description}>{description}</DialogDescription>
      </div>
      {children && <div className={styles.body} data-folio-section="body" tabIndex={document ? 0 : undefined} role={document ? "region" : undefined}
        aria-label={document ? "Document details" : undefined}>{children}</div>}
      {actions && <div className={styles.footer} data-folio-section="footer">{actions}</div>}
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
    trigger={trigger} document branded={Boolean(issued)} actions={<div className={styles.receiptActions}>
      <FolioBillTotals document={document} presentation="salon" />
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
  title: string; description: string; status?: string; reference?: string; actions?: ReactNode;
}) {
  return <OperationalDialog {...{ trigger, open, onOpenChange, onCloseAutoFocus, title, description, actions }} size="acknowledgement" branded>
    {(status || reference) && <dl className={styles.totals}>
      {status && <div className={styles.line}><dt>Status</dt><dd>{status}</dd></div>}
      {reference && <div className={styles.line}><dt>Reference</dt><dd>{reference}</dd></div>}
    </dl>}
  </OperationalDialog>;
}

export function StandardConfirmation({ contentClassName, artwork, trigger, open, onOpenChange, pending, onCloseAutoFocus, onOpenAutoFocus, title, description, children,
  cancelLabel, confirmLabel, cancelVariant, confirmVariant, destructive, disabled, failureMessage = "The action could not be completed. Please try again.", onConfirm, atelierMotion }: DialogState & {
  contentClassName?: string;
  artwork?: ReactNode;
  title: ReactNode; description: string; cancelLabel: string; confirmLabel: string;
  children?: ReactNode;
  destructive?: boolean; disabled?: boolean; failureMessage?: string; onConfirm: () => boolean | void | Promise<boolean | void>;
  cancelVariant?: ComponentProps<typeof Button>["variant"]; confirmVariant?: ComponentProps<typeof Button>["variant"];
}) {
  const inFlight = useRef(false);
  const opener = useRef<HTMLElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = pending || submitting;
  const state = useFolioDialogState(open, onOpenChange, busy);

  async function confirm() {
    if (inFlight.current || pending || disabled) return;
    inFlight.current = true;
    setSubmitting(true);
    setFailed(false);
    try {
      if (await onConfirm() === false) setFailed(true);
      else state.onOpenChange(false);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const cancel = <AlertDialogCancel variant={cancelVariant ?? (destructive ? "customer-primary" : atelierMotion ? "customer-secondary" : "customer-tertiary")}
    disabled={busy}>{cancelLabel}</AlertDialogCancel>;
  const action = <Button type="button" variant={confirmVariant ?? (destructive ? "customer-danger-link" : "customer-primary")} size="customer"
    pending={submitting} disabled={pending || disabled} onClick={() => void confirm()}>{confirmLabel}</Button>;
  return <AlertDialog {...state} onOpenChange={(next) => { if (next) setFailed(false); state.onOpenChange(next); }}>
    {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
    <AlertDialogContent appearance="private-salon" className={contentClassName} atelierMotion={atelierMotion} aria-busy={busy || undefined}
      onCloseAutoFocus={(event) => {
        onCloseAutoFocus?.(event);
        if (!trigger && !event.defaultPrevented && opener.current?.isConnected) {
          event.preventDefault();
          opener.current.focus({ preventScroll: true });
        }
      }}
      onOpenAutoFocus={(event) => {
        const active = document.activeElement;
        opener.current = active instanceof HTMLElement ? active : null;
        onOpenAutoFocus?.(event);
      }} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}>
      {artwork}
      <div className={styles.dialogHeader}>
        <AlertDialogTitle className={styles.dialogTitle}>{title}</AlertDialogTitle>
        <AlertDialogDescription className={styles.description}>{description}</AlertDialogDescription>
      </div>
      {children && <div className={styles.body}>{children}</div>}
      {failed && <p role="alert" className={styles.dialogError}>{failureMessage}</p>}
      <div className={styles.footer}>
        {destructive ? cancel : action}
        <div className={styles.salonAlternatives}>{destructive ? action : cancel}</div>
      </div>
    </AlertDialogContent>
  </AlertDialog>;
}
