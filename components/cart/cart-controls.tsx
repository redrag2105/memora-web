"use client";

import { useRef, useState, type ReactNode } from "react";
import { Ellipsis, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DesignCodeActions, useDesignCodeAction } from "./design-code-actions";

type CartDestructiveAction = { label: string; title: string; description: string; run: () => void };

function CartOptions({ label, disabled, duplicate, share, destructive, destructiveDisabled, removeLabel }: {
  label: string; disabled: boolean; duplicate?: () => void; share?: ReactNode; destructive?: CartDestructiveAction;
  destructiveDisabled?: boolean; removeLabel?: string;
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
    {(duplicate || share || destructive && !removeLabel) && <DropdownMenu open={menu} onOpenChange={setMenu} modal={false}>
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
        {destructive && !removeLabel && <DropdownMenuItem variant="destructive" disabled={disabled || destructiveDisabled}
          className={cn(itemClass, "data-[variant=destructive]:text-customer-error data-[variant=destructive]:focus:text-customer-error")}
          onSelect={() => show("destructive")}>{destructive.label}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>}
    {share && <Dialog open={dialog === "share"} onOpenChange={(open) => { if (!open) setDialog(null); }}>
      <DialogContent appearance="luminous" onCloseAutoFocus={restore}>
        <DialogHeader>
          <DialogTitle>Share design</DialogTitle>
          <DialogDescription>Manage the preview link and Design Code for this ring.</DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-3">{share}</div>
      </DialogContent>
    </Dialog>}
    {destructive && <AlertDialog open={dialog === "destructive"} onOpenChange={(open) => setDialog(open ? "destructive" : null)}>
      {removeLabel && <AlertDialogTrigger asChild>
        <Button type="button" variant="customer-danger-link" size="customer" className="px-2"
          disabled={disabled || destructiveDisabled} aria-label={removeLabel}>Remove</Button>
      </AlertDialogTrigger>}
      <AlertDialogContent appearance="customer" className="wrap-anywhere" onCloseAutoFocus={removeLabel ? undefined : restore}>
        <AlertDialogHeader>
          <AlertDialogTitle>{destructive.title}</AlertDialogTitle>
          <AlertDialogDescription>{destructive.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="customer-destructive" disabled={disabled || destructiveDisabled} onClick={destructive.run}>{destructive.label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>}
  </>;
}

export function CartItemOptions({ scope, draftId, name, disabled, sharingDisabled, duplicate, remove }: {
  scope: "account" | "guest"; draftId: string; name: string; disabled: boolean;
  sharingDisabled?: boolean; duplicate?: () => void; remove?: () => void;
}) {
  const shareLocked = disabled || Boolean(sharingDisabled);
  const previewLink = useDesignCodeAction({ scope, draftId, disabled: shareLocked, purpose: "PREVIEW_LINK" });
  const designCode = useDesignCodeAction({ scope, draftId, disabled: shareLocked });
  return <CartOptions label={`Ring options for ${name}`} disabled={disabled} duplicate={duplicate} removeLabel={`Remove ${name}`}
    share={!sharingDisabled && <>
      <DesignCodeActions action={previewLink} />
      <DesignCodeActions action={designCode} />
    </>}
    destructive={remove && {
      label: "Remove ring", title: `Remove ${name}?`, run: remove,
      description: scope === "account" ? "This saved ring will be removed from your cart. Any unused Design Code for this ring will be revoked."
        : "This saved ring will be removed from your guest cart.",
    }} />;
}

export function CartSelection({ selected, selectable, checked, toggleAll, remove, removableCount, removing, scope, locked, stale, clear }: {
  selected: readonly string[]; selectable: boolean;
  checked: boolean | "mixed"; toggleAll: () => void; remove: (ids: readonly string[]) => void; removableCount: number;
  removing: boolean; scope: "account" | "guest";
  locked: boolean; stale: boolean; clear?: () => void;
}) {
  const [confirmation, setConfirmation] = useState<readonly string[]>([]);
  const count = selected.length;
  const confirmedCount = confirmation.length;
  const selectionChanged = confirmedCount !== count || confirmation.some((id, index) => id !== selected[index]);
  return <div className="flex flex-wrap items-center justify-between gap-x-2 border-y border-customer-border/45 py-1">
    <label className="inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-customer-ink">
      <input type="checkbox" className="size-5 accent-customer-ink" disabled={locked || !selectable} checked={checked === true}
        ref={(input) => { if (input) input.indeterminate = checked === "mixed"; }}
        aria-checked={checked} onChange={toggleAll} />
      {checked === true ? "Deselect all" : "Select all"}
    </label>
    <div className="ml-auto flex min-h-11 flex-wrap items-center justify-end gap-x-2">
      <p aria-live="polite" className="text-right text-xs whitespace-nowrap text-customer-muted sm:text-sm">{count} selected</p>
      <div className="w-20 shrink-0 sm:w-32">
      <AlertDialog onOpenChange={(open) => { if (open) setConfirmation([...selected]); }}>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="customer-danger-link" size="customer"
            aria-label={`Remove ${count} selected ${count === 1 ? "ring" : "rings"}`} disabled={locked || stale || count === 0 || count !== removableCount}
            className={cn("w-full gap-1 px-1 text-xs whitespace-nowrap sm:text-sm",
              !count && !removing && "invisible opacity-0")}>
            <Trash2 aria-hidden className="size-3.5 shrink-0" />
            <span>{removing ? "Removing…" : <>Remove<span className="max-sm:hidden"> selected</span></>}</span>
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent appearance="customer">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {confirmedCount} selected {confirmedCount === 1 ? "ring" : "rings"}?</AlertDialogTitle>
            <AlertDialogDescription>{selectionChanged ? "Your selection changed. Close this dialog and review it again."
              : confirmedCount === 1 ? "This design will be removed from your cart." : "These designs will be removed from your cart."}
              {!selectionChanged && scope === "account" && " Any unused Design Codes for the removed designs will be revoked."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep {confirmedCount === 1 ? "ring" : "rings"}</AlertDialogCancel>
            <AlertDialogAction variant="customer-destructive" disabled={locked || stale || selectionChanged || count !== removableCount}
              onClick={() => remove(confirmation)}>
              Remove {confirmedCount} {confirmedCount === 1 ? "ring" : "rings"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
      {clear && <CartOptions label="Cart options" disabled={locked} destructiveDisabled={stale} destructive={{
        label: "Clear cart", title: "Clear your guest cart?", description: "All saved rings in this guest cart will be removed.", run: clear,
      }} />}
    </div>
    {removableCount < count && <p className="w-full text-sm text-customer-muted">
      {removableCount} of {count} selected rings can be removed. Deselect any ring without a Remove option to continue.
    </p>}
  </div>;
}
