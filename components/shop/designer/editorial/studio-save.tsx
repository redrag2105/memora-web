"use client";

import { useRef, useState } from "react";
import { Bookmark, Check, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestOrderSyncPath } from "@/lib/guest-order-sync";
import { customerToast } from "@/lib/ui/customer-toast";

const saveClass = "min-w-11 gap-1.5 px-2.5 shadow-none";

export type StudioDraftState = "unsaved" | "saving" | "saved" | "failed";

export function acknowledgeStudioDraft(toastId: string) {
  customerToast.success("Draft saved on this device.", { id: toastId });
}

export function StudioMutationNotice({ text, checkCart, needsGuestSync, reviewCartHref }: {
  text?: string; checkCart: boolean; needsGuestSync?: boolean; reviewCartHref?: string;
}) {
  return <p id={checkCart ? "studio-action-reason" : undefined} role="alert" className="mb-3 text-sm leading-snug text-customer-error">
    {checkCart ? <>Check your <Link href="/cart" className="font-semibold underline">cart</Link> to confirm the last save.</> : text}
    {!checkCart && reviewCartHref && <> <Link href={reviewCartHref} className="font-semibold underline underline-offset-2">Review rings in Cart</Link></>}
    {needsGuestSync && <> <Link href={guestOrderSyncPath} target="_blank" rel="noopener"
      className="font-semibold underline underline-offset-2">Sync guest orders in a new tab</Link></>}
  </p>;
}

export function StudioSaveMenu({ edit, busy, blocked, clean, draftBlocked, saved, keptOnDevice, repair, onLocal, onCart }: {
  edit: boolean; busy: boolean; blocked?: string; clean?: boolean; draftBlocked?: boolean; saved: boolean;
  keptOnDevice?: boolean;
  repair?: { label: string; run: () => void; movesFocus?: boolean };
  onLocal: () => void; onCart: () => void;
}) {
  const label = edit ? (clean ? "Saved" : "Save changes") : "Save design";
  const [open, setOpen] = useState(false);
  const movingToField = useRef(false);
  const editRecovery = Boolean(edit && blocked && !clean);
  if (open && !editRecovery) setOpen(false);
  const trigger = <Button type="button" variant="customer-secondary" size="customer" className={`${saveClass} ${edit ? "min-[1050px]:min-w-32" : ""}`}
    pending={busy} pendingLabel={<span className="hidden min-[1050px]:inline">Saving…</span>}
    aria-label={busy ? "Saving design" : label} aria-description={clean ? blocked : undefined}
    title={blocked ?? (keptOnDevice ? "Saved on this device" : label)} disabled={edit && clean}
    onClick={edit && !editRecovery ? (event) => { event.preventDefault(); onCart(); } : undefined}>
    {saved ? <Check aria-hidden className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-160" />
      : keptOnDevice ? <HardDrive aria-hidden /> : <Bookmark aria-hidden />}
    <span className="hidden min-[1050px]:inline">{edit ? label : "Save"}</span>
  </Button>;
  if (edit) return <Popover open={open && editRecovery} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent motion="slide" align="end" aria-label="Save changes"
      onCloseAutoFocus={(event) => {
        if (movingToField.current) event.preventDefault();
        movingToField.current = false;
      }}
      className="w-[min(19rem,calc(100vw-1.5rem))] rounded-(--radius-action) border border-customer-border/35 bg-customer-surface p-3 shadow-sm">
      <PopoverTitle>Save changes</PopoverTitle>
      <PopoverDescription role="status">{blocked}</PopoverDescription>
      {repair && <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={() => {
        movingToField.current = Boolean(repair.movesFocus);
        setOpen(false);
        repair.run();
      }}>{repair.label}</Button>}
      {!draftBlocked && <Button type="button" variant="customer-tertiary" size="customer" className="w-fit px-2" onClick={() => {
        setOpen(false);
        onLocal();
      }}>Keep draft on this device</Button>}
    </PopoverContent>
  </Popover>;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-[min(19rem,calc(100vw-1.5rem))] p-2">
      <DropdownMenuItem className="min-h-11" disabled={draftBlocked} onSelect={onLocal}>Save draft on this device</DropdownMenuItem>
      <DropdownMenuItem className="min-h-11" disabled={Boolean(blocked)} onSelect={onCart}>Save to cart</DropdownMenuItem>
      {blocked && <p className="px-2 pt-1 pb-2 text-xs leading-relaxed text-shop-muted">{blocked}</p>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

export function StudioResumeNotice({ busy, error, changedRevision, comparison, onResume, onFresh }: {
  busy: boolean; error?: string; changedRevision?: boolean; comparison?: { current: string; previous: string };
  onResume: () => void; onFresh: () => void;
}) {
  const notice = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!prefersReducedMotion()) gsap.from(notice.current, { opacity: 0, y: 4, duration: 0.24,
      ease: "power2.out", clearProps: "opacity,transform" });
  }, { scope: notice });
  return <div ref={notice} className="mb-4 grid gap-2 rounded-xl border border-ring-primary/13 bg-(--luminous-porcelain) px-3 py-3">
    <h3 className="text-base font-bold">{comparison ? "Choose your starting point" : "Resume your design?"}</h3>
    <p className="text-sm leading-snug text-shop-muted">{changedRevision
      ? "Your cart design has changed. Review the current version before resuming the draft on this device."
      : comparison ? "The previous design will stay saved on this device." : "You have an unfinished draft on this device."}</p>
    {comparison && <dl className="grid gap-2 border-y border-ring-primary/12 py-2 text-sm">
      <div><dt className="font-semibold">Current selection</dt><dd className="text-shop-muted">{comparison.current}</dd></div>
      <div><dt className="font-semibold">Previous design</dt><dd className="text-shop-muted">{comparison.previous}</dd></div>
    </dl>}
    {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {comparison && <Button type="button" variant="customer-primary" size="customer" disabled={busy}
        onClick={onFresh}>Customize current selection</Button>}
      <Button type="button" variant={comparison ? "customer-secondary" : "sculptural-studio"} size="customer" pending={busy}
        pendingLabel="Checking…" onClick={onResume}>{comparison ? "Resume previous design" : "Resume"}</Button>
      {!comparison && <Button type="button" variant="customer-tertiary" size="customer" disabled={busy} onClick={onFresh}>Start fresh</Button>}
    </div>
  </div>;
}

export function StudioLeaveDialog({ open, mode, busy, error, canSave, canKeepDraft, onClose, onCart, onDraft, onDiscard, onCheckCart, restoreFocus, cartHref = "/cart" }: {
  open: boolean; mode: "complete" | "unfinished" | "edit" | "unknown"; busy: boolean; error?: string; canSave: boolean;
  canKeepDraft: boolean;
  onClose: () => void; onCart: () => void; onDraft: () => void; onDiscard: () => void; onCheckCart: () => void; restoreFocus: () => void;
  cartHref?: string;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const edit = mode === "edit";
  const heading = edit ? (canSave ? "Save your changes?" : "Keep your unfinished changes?") : mode === "unknown" ? "Check your cart" :
    mode === "complete" ? "Keep your design?" : "Keep your unfinished design?";
  const description = edit ? (canSave ? "Save this design before leaving Studio." : "Review your selections before updating this ring in your cart.")
    : mode === "unknown" ? "A save needs to be checked in your cart. Your work can stay on this device while you check."
      : mode === "complete" ? "You've made changes to your ring. Save your design before leaving so you can return to it later."
        : "Your design isn't ready for the cart yet. Keep a draft on this device and finish it later.";
  return <OperationalDialog atelierMotion open={open} onOpenChange={(next) => { if (!next) onClose(); }}
    pending={busy} title={heading} description={description} titleRef={title}
    onOpenAutoFocus={(event) => { event.preventDefault(); title.current?.focus({ preventScroll: true }); }}
    onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}
    actions={<>
      {mode === "unknown" ? <>
        {canKeepDraft && <Button type="button" variant="customer-primary" size="customer" disabled={busy} onClick={onCheckCart}>
          Keep draft & check cart
        </Button>}
        {(!canKeepDraft || error) && !busy && <Button asChild variant={canKeepDraft ? "customer-secondary" : "customer-primary"} size="customer">
          <Link href={cartHref} target="_blank" rel="noopener">Check cart in a new tab</Link>
        </Button>}
      </> : <>
        {edit && canSave && <Button type="button" variant="customer-primary" size="customer" pending={busy} pendingLabel="Saving…" onClick={onCart}>Save changes & leave</Button>}
        {canKeepDraft && <Button type="button" variant={edit && canSave ? "customer-secondary" : "customer-primary"} size="customer" disabled={busy}
          onClick={onDraft}>Save draft & leave</Button>}
        {!edit && canSave && <Button type="button" variant={canKeepDraft ? "customer-secondary" : "customer-primary"} size="customer"
          pending={busy} pendingLabel="Adding to bag…" onClick={onCart}>Add to bag & leave</Button>}
      </>}
      <div className="flex flex-wrap justify-center gap-x-2">
        <Button type="button" variant="customer-tertiary" size="customer" disabled={busy} onClick={onClose}>Keep designing</Button>
        {mode !== "unknown" && <Button type="button" variant="customer-danger-link" size="customer" disabled={busy}
          onClick={onDiscard}>{edit ? "Keep cart item unchanged" : mode === "complete" ? "Leave without saving" : "Discard unsaved changes"}</Button>}
      </div>
    </>}>
    {error && <p role="alert" className="text-sm leading-relaxed text-customer-error">{error}</p>}
  </OperationalDialog>;
}

export function StudioFreshDialog({ open, uncertain, onClose, onConfirm, restoreFocus }: {
  open: boolean; uncertain?: boolean; onClose: () => void; onConfirm: () => boolean; restoreFocus: () => void;
}) {
  const onOpenChange = (next: boolean) => { if (!next) onClose(); };
  const onCloseAutoFocus = (event: Event) => { event.preventDefault(); restoreFocus(); };
  if (uncertain) return <OperationalDialog atelierMotion {...{ open, onOpenChange, onCloseAutoFocus }}
    title="Check the previous save"
    description="Check your cart for the previous save before starting a fresh design. Your device draft is still available."
    actions={<>
      <Button asChild variant="customer-primary" size="customer"><Link href="/cart" target="_blank" rel="noopener">Check cart in a new tab</Link></Button>
      <Button type="button" variant="customer-tertiary" size="customer" onClick={onClose}>Keep draft</Button>
    </>} />;
  return <StandardConfirmation atelierMotion {...{ open, onOpenChange, onCloseAutoFocus }} destructive
    title="Start a fresh design?" description="This removes the unfinished draft on this device. Rings already saved in your cart stay there."
    cancelLabel="Keep draft" confirmLabel="Start fresh" onConfirm={onConfirm}
    failureMessage="This device could not remove the draft. You can keep working with the saved draft." />;
}
