"use client";

import { useRef, useState, type ReactNode } from "react";
import { CircleMinus, Ellipsis, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { cn } from "@/lib/utils";
import { PreviewLinkActions, usePreviewLink } from "./design-code-actions";
import styles from "./shopping-bag.module.css";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CheckoutRingThumbnail } from "./checkout-summary";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

type BagRing = { draftId: string; updatedAt?: string; templateName: string; materialName: string; preview?: DesignPreviewDescriptor };

export function RemoveRings({ rings, disabled, onRemove }: {
  rings: readonly BagRing[]; disabled: boolean;
  onRemove: (ids: readonly string[]) => Promise<boolean | void>;
}) {
  const [snapshot, setSnapshot] = useState<readonly BagRing[]>([]);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const changed = rings.length !== snapshot.length || snapshot.some((r, i) => r.draftId !== rings[i]?.draftId || r.updatedAt !== rings[i]?.updatedAt);
  const first = snapshot[0];
  const plural = snapshot.length > 1;
  async function confirm() {
    if (pending || disabled || changed) return;
    setPending(true);
    try {
      if (await onRemove(snapshot.map(r => r.draftId)) === false) setFailed(true);
      else setSnapshot([]);
    } catch {
      setFailed(true);
    } finally { setPending(false); }
  }
  return <Dialog open={!!first} onOpenChange={open => {
    if (pending) return;
    setFailed(false);
    setSnapshot(open ? [...rings] : []);
  }}>
    <DialogTrigger className={styles.erase} disabled={disabled || !rings.length}
      aria-label={rings.length === 1 ? `Remove ${rings[0].templateName}` : `Remove ${rings.length} selected rings`}>
      <CircleMinus size={17} aria-hidden /> Remove
    </DialogTrigger>
    <DialogContent className={styles.confirm} overlayClassName={styles.veil} showCloseButton={!pending}>
      {first && <>
        <div className={styles.silk}>
          <CheckoutRingThumbnail design={first.preview} materialName={first.materialName} />
        </div>
        <span>Shopping bag</span>
        <DialogTitle>Remove {plural ? "these" : "this"} <em>{plural ? "rings" : "ring"}</em>?</DialogTitle>
        <DialogDescription>{snapshot.map(r => r.templateName).join(", ")}</DialogDescription>
        {(changed || failed) && !pending && <p role="alert">{failed ? "We couldn’t confirm removal. Check your bag before trying again." : "Your selection changed. Close this dialog and review it again."}</p>}
        <div className={styles.decisions}>
          <button type="button" autoFocus disabled={pending} onClick={() => setSnapshot([])}><ShoppingBag size={18} aria-hidden />Keep in bag</button>
          <button type="button" disabled={disabled || pending || changed || failed} onClick={() => void confirm()}>
            <CircleMinus size={18} aria-hidden />{pending ? "Removing…" : plural ? `Remove ${snapshot.length} rings` : "Remove ring"}
          </button>
        </div>
      </>}
    </DialogContent>
  </Dialog>;
}

type CartDestructiveAction = { label: string; title: string; description: string; run: () => boolean | void | Promise<boolean | void> };

function CartOptions({ label, disabled, duplicate, share, destructive, destructiveDisabled }: {
  label: string; disabled: boolean; duplicate?: () => void; share?: ReactNode; destructive?: CartDestructiveAction;
  destructiveDisabled?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"share" | "destructive" | null>(null);
  function show(next: typeof dialog) {
    setDialog(next);
    setMenu(false);
  }
  const restore = (event: Event) => {
    event.preventDefault();
    trigger.current?.focus({ preventScroll: true });
  };
  const itemClass = "min-h-11 cursor-pointer px-3 font-medium focus:bg-customer-disabled/55 focus:text-customer-ink";

  return <>
    {(duplicate || share || destructive) && <DropdownMenu open={menu} onOpenChange={setMenu} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button ref={trigger} type="button" variant="customer-icon" size="customer-icon" aria-label={label} disabled={disabled}>
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12} aria-label={label} inert={!menu}
        className="z-[60] w-49 border border-customer-border/30 bg-customer-surface text-customer-ink shadow-sm ring-0 duration-180 motion-reduce:animate-none"
        onCloseAutoFocus={(event) => { if (dialog) event.preventDefault(); }}>
        {duplicate && <DropdownMenuItem className={itemClass} disabled={disabled}
          onSelect={duplicate}>Duplicate design</DropdownMenuItem>}
        {share && <DropdownMenuItem className={itemClass} disabled={disabled}
          onSelect={() => show("share")}>Share design</DropdownMenuItem>}
        {destructive && <DropdownMenuItem variant="destructive" disabled={disabled || destructiveDisabled}
          className={cn(itemClass, "data-[variant=destructive]:text-customer-error data-[variant=destructive]:focus:text-customer-error")}
          onSelect={() => show("destructive")}>{destructive.label}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>}
    {share && <OperationalDialog open={dialog === "share"} onOpenChange={(open) => { if (!open) setDialog(null); }}
      size="selection" title="Share design" description="Create or revoke a view-only link for this ring."
      onCloseAutoFocus={restore}>
      <div className="grid min-w-0 gap-3">{share}</div>
    </OperationalDialog>}
    {destructive && <StandardConfirmation open={dialog === "destructive"} onOpenChange={(open) => setDialog(open ? "destructive" : null)}
      destructive title={destructive.title} description={destructive.description} confirmLabel={destructive.label}
      cancelLabel="Keep cart" disabled={disabled || destructiveDisabled}
      failureMessage="The change could not be confirmed. Review your cart before trying again."
      onCloseAutoFocus={restore} onConfirm={destructive.run} />}
  </>;
}

export function CartItemMenu({ ring, scope, disabled, duplicate }: {
  ring: BagRing; scope: "account" | "guest"; disabled: boolean; duplicate?: () => void;
}) {
  const previewLink = usePreviewLink({ scope, draftId: ring.draftId, disabled });
  return <CartOptions label={`Ring options for ${ring.templateName}`} disabled={disabled} duplicate={duplicate}
    share={<PreviewLinkActions action={previewLink} />} />;
}

export function CartSelection({ items, navigation, selected, selectable, checked, toggleAll, remove, removableCount, removing, menu, locked, stale, clear }: {
  items: readonly BagRing[]; navigation: ReactNode;
  selected: readonly string[]; selectable: boolean;
  checked: boolean | "mixed"; toggleAll: () => void; remove: (ids: readonly string[]) => Promise<boolean>; removableCount: number;
  removing: boolean; menu?: ReactNode;
  locked: boolean; stale: boolean; clear?: () => Promise<boolean | void>;
}) {
  const count = selected.length;
  const rings = items.filter(item => selected.includes(item.draftId));
  return <div className={styles.toolbar}>
    <div className={styles.selection}>
      <button type="button" disabled={locked || !selectable} onClick={toggleAll}>
        {checked === true ? "Deselect all" : "Select all"}
      </button>
      <span aria-live="polite">{count} selected</span>
      {count > 0 && <RemoveRings rings={rings} onRemove={remove}
        disabled={locked || stale || removing || count !== removableCount || count !== rings.length} />}
    </div>
    {menu}
    {navigation}
    {clear && <CartOptions label="Cart options" disabled={locked} destructiveDisabled={stale} destructive={{
        label: "Clear cart", title: "Clear your guest cart?", description: "All saved rings in this guest cart will be removed.", run: clear,
      }} />}
    {removableCount < count && <p className="w-full text-sm text-customer-muted">
      {removableCount} of {count} selected rings can be removed. Deselect any ring without a Remove option to continue.
    </p>}
  </div>;
}
