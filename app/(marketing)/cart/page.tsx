"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { displayedCartEstimate, selectedCartEstimate } from "@/lib/catalog/cart-selection";
import { CartError, CartLayout, CartSelection, CartSkeleton, CartSummary, EmptyCart, cartAction } from "@/components/cart/cart-layout";
import { CartItemCard } from "@/components/cart/cart-item-card";
import { canEditPlainGuestDraft } from "@/lib/catalog/guest-cart";
import { DesignCodeActions } from "@/components/cart/design-code-actions";
import { DesignCodeTicket } from "@/components/cart/design-code-ticket";
import { useAccountCart } from "@/components/cart/use-account-cart";
import { useCartPrices, type CartPrice } from "@/components/cart/use-cart-prices";
import { studioCartHref } from "@/lib/catalog/studio-retail";
import { accountSignInHref } from "@/lib/account-destination";
import { guestCartPendingLabels, useGuestCart } from "@/components/cart/use-guest-cart";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateTime, formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { studioCartError } from "@/components/shop/designer/studio-cart-add";

const cartButton = buttonVariants({ variant: "customer-secondary", size: "customer", className: "rounded-full" });
const editButton = cartAction;
const removeButton = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2 hover:text-customer-error" });

const cartDialogMotion = "wrap-anywhere duration-180 data-open:zoom-in-100 data-closed:zoom-out-100 data-open:slide-in-from-top-1 data-closed:slide-out-to-top-1";

const accountPackageName = { NONE: undefined, FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };
export default function CartPage() {
  const { state, refresh, refreshing, claim, claiming, changeRing, changing, feedback, selected, toggleSelection, previewPrice } = useAccountCart();
  const items = state.phase === "ready" ? state.account.cart.items : [];
  const prices = useCartPrices(items.filter(({ reviewKey }) => reviewKey).map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  if (state.phase === "signed-out") return <LiveCart canSignIn />;
  if (state.phase === "loading") return <CartSkeleton />;

  const guest = state.phase === "ready" ? state.guest : null;
  const cartLocked = refreshing || claiming || changing !== null;
  const estimateBlocked = cartLocked || feedback?.error;
  const selectedTotal = selectedCartEstimate(selected, items, prices);
  const ticket = state.phase === "ready" &&
    <DesignCodeTicket scope="account" disabled={Boolean(estimateBlocked)} onSaved={(id) => void refresh(id)} />;
  return (
    <CartLayout
      count={state.phase === "ready" ? items.length : undefined}
      busy={cartLocked}
      items={<>
        {state.phase === "error" && <CartError message={state.access ? state.message : undefined}>
          <button type="button" className={cartButton} onClick={() => void refresh()}>Try again</button>
        </CartError>}
        {state.phase === "ready" && <>
          <StudioCartFeedback />
          {feedback && <p ref={feedbackRef} tabIndex={feedback.focus ? -1 : undefined}
            role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-customer-error")}>{feedback.message}</p>}
          {refreshing && <p role="status" className="text-sm text-customer-muted">Refreshing your cart…</p>}
          {claiming && <p role="status" className="text-sm">Moving guest rings and checking your carts…</p>}
          {state.guestError && <p role="status" className="text-sm text-ring-primary/75">{state.guestError}</p>}
          {guest?.revision && <section aria-labelledby="guest-rings-title" className={customerUi.panel}>
            <h2 id="guest-rings-title" className="font-serif text-2xl">{guest.items.length} {guest.items.length === 1 ? "ring" : "rings"} saved as a guest</h2>
            <p className="mt-2 text-sm text-shop-muted">Move all eligible rings from this guest cart to your account. Estimates may update.</p>
            <ul className="mt-4 divide-y divide-ring-primary/10">
              {guest.items.map((item, index) => <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm">
                <span className="min-w-0 wrap-anywhere">{item.templateName} · {item.materialName} · Size {item.targetSize}</span>
                <span className="font-semibold">{item.estimatedPrice ? formatVND(item.estimatedPrice) : "Estimate unavailable"}</span>
              </li>)}
            </ul>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className={cn("mt-3", cartButton)} disabled={cartLocked || feedback?.error}>Move guest rings</button>
              </AlertDialogTrigger>
              <AlertDialogContent appearance="customer" className={cartDialogMotion}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Move guest rings to your account?</AlertDialogTitle>
                  <AlertDialogDescription>All eligible rings in this guest cart will move to your signed-in account. Rings that cannot be moved will stay in the guest cart.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction disabled={claiming} onClick={() => void claim()}>Move rings</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>}
          {items.length > 0 && <CartSelection count={selected.length} />}
          {items.length ? items.map((item) => {
            const selectedItem = selected.includes(item.draftId);
            const price = prices[item.draftId];
            return <CartItemCard key={item.draftId} name={item.templateName}
              price={displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice)} packageName={accountPackageName[item.personalizationPackage]}
              selected={selectedItem} onToggle={item.reviewKey ? () => toggleSelection(item.draftId) : undefined}
              disableToggle={estimateBlocked || (!selectedItem && selected.length >= 2)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                {item.gemstoneCount > 0 && <Detail label="Gemstones" value={String(item.gemstoneCount)} />}
                <Detail label="Size" value={String(item.targetSize)} />
                {item.memoryEnabled && <Detail label="Digital Memory" value="Included" />}
                {item.hasMaintenance && <Detail label="Care plan" value={item.maintenancePlan ? retailCarePlanLabel : "Included"} />}
              </>}
            >
              <CartPriceNote price={price} inStock={item.inStock} />
              <div className="flex min-w-0 flex-wrap items-center gap-x-1">
                <EditCartLink scope="account" draftId={item.draftId} disabled={Boolean(estimateBlocked)} />
                {item.removeKey && <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button type="button" className={removeButton} disabled={cartLocked || feedback?.error}>
                      {changing?.action === "remove" && changing.draftId === item.draftId ? "Removing ring…" : "Remove"}
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent appearance="customer" className={cartDialogMotion}>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove {item.templateName}?</AlertDialogTitle>
                      <AlertDialogDescription>This saved ring will be removed from your cart. Any unused Design Code for this ring will be revoked.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep ring</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" disabled={cartLocked} onClick={() => void changeRing("remove", item.draftId)}>
                        Remove ring
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>}
              </div>
              <CartSharing scope="account" draftId={item.draftId} disabled={Boolean(estimateBlocked)}
                onCopy={item.duplicateKey ? () => void changeRing("copy", item.draftId) : undefined}
                copying={changing?.action === "copy" && changing.draftId === item.draftId} />
            </CartItemCard>;
          }) : !guest?.revision && <EmptyCart />}
          {!items.length && <div className="mx-auto max-w-96">{ticket}</div>}
        </>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && <>
        <CartSummary selected={selected} total={selectedTotal} disabled={Boolean(estimateBlocked)}>
          <button type="button" disabled={cartLocked} className={cartAction} onClick={() => void refresh()}>Refresh cart</button>
        </CartSummary>
        {ticket}
      </>}
    />
  );
}

function LiveCart({ canSignIn = false }: { canSignIn?: boolean }) {
  const {
    state, pending, feedback, selected, sizeEditor, load, refreshing, refreshFailed, change, openSize, closeSize, saveSize,
    previewPrice, toggleSelection,
  } = useGuestCart(true);
  const items = state.phase === "ready" ? state.cart.items : [];
  const expiresAt = state.phase === "ready" ? state.cart.expiresAt : undefined;
  const prices = useCartPrices(items.map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  const total = selectedCartEstimate(selected, items, prices);
  const cartLocked = refreshing || pending !== null || sizeEditor?.phase === "loading";
  const stale = refreshFailed || Boolean(feedback?.error);
  if (state.phase === "loading") return <CartSkeleton />;
  const ticket = state.phase === "ready" &&
    <DesignCodeTicket scope="guest" disabled={cartLocked || stale} onSaved={(id) => void load("current", id)} />;

  return (
    <CartLayout
      count={state.phase === "ready" ? items.length : undefined}
      busy={cartLocked}
      items={<>
        {state.phase === "error" && (
          <CartError message={state.recovery !== "retry" || state.meaningful ? state.message : undefined}>
            {state.recovery !== "retry" && <p className="w-full text-sm text-customer-muted">A new guest session starts with an empty cart and consultation history.</p>}
            {state.recovery !== "guest-expired" && <button type="button" className={cartButton}
              onClick={() => void load(state.recovery === "cart-expired" ? "current" : "ensure")}>Try again</button>}
            {state.recovery !== "retry" && <button type="button" className={cartButton} onClick={() => void load("restart")}>Start a new guest session</button>}
          </CartError>
        )}
        {refreshing && <p role="status" className="text-sm text-customer-muted">Refreshing your cart…</p>}
        {refreshFailed && <p role="alert" className="text-sm text-customer-error">Couldn’t refresh your cart. Try again.</p>}
        {pending && <p role="status" className="text-sm">{guestCartPendingLabels[pending]}</p>}
        {state.phase === "ready" && <StudioCartFeedback />}
        {feedback && <p ref={feedbackRef} tabIndex={feedback.focus ? -1 : undefined}
          role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-customer-error")}>{feedback.text}</p>}
        {canSignIn && items.length > 0 && <p className="text-sm text-ring-primary/75">
          <Link href={accountSignInHref(studioCartHref(selected))} className="font-semibold underline underline-offset-4">Sign in</Link> to move your guest rings to your account.
        </p>}
        {expiresAt && items.length > 0 && <p className="text-sm text-ring-primary/70">Guest cart expires <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.</p>}
        {items.length > 0 && <CartSelection count={selected.length} />}
        {state.phase === "ready" && (items.length ? items.map((item) => {
          const selectedItem = selected.includes(item.draftId);
          const price = prices[item.draftId];
          const editor = sizeEditor?.draftId === item.draftId ? sizeEditor : null;
          const editorId = `size-editor-${item.draftId}`;
          const packageName = accountPackageName[item.configuration?.personalizationPackage ?? "NONE"];
          const gemstoneCount = item.configuration?.gemstoneSelections.length ?? 0;
          const canEdit = canEditPlainGuestDraft(item);
          return (
            <CartItemCard
              key={item.draftId}
              name={item.templateName}
              price={displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice)}
              packageName={packageName}
              selected={selectedItem}
              disableToggle={cartLocked || stale || (!selectedItem && selected.length >= 2)}
              onToggle={() => toggleSelection(item.draftId)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                {gemstoneCount > 0 && <Detail label="Gemstones" value={String(gemstoneCount)} />}
                <Detail label="Size" value={String(item.targetSize)} />
                {item.configuration?.memoryEnabled && <Detail label="Digital Memory" value="Included" />}
                {item.maintenancePlan && <Detail label="Care plan" value={retailCarePlanLabel} />}
              </>}
            >
              <CartPriceNote price={price} inStock={item.inStock} />
              <div className="flex min-w-0 flex-wrap items-center gap-x-1">
                {!editor && item.updatedAt && <EditCartLink scope="guest" draftId={item.draftId} disabled={cartLocked || stale} />}
                {canEdit && !item.updatedAt && <button type="button" className={cartButton} aria-expanded={Boolean(editor)} aria-controls={editor ? editorId : undefined}
                  disabled={stale || pending !== null || (cartLocked && !editor)} onClick={() => editor ? closeSize() : void openSize(item.draftId)}>
                  {editor ? "Cancel size edit" : "Edit size"}
                </button>}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button type="button" className={removeButton} disabled={cartLocked || stale}>Remove</button>
                  </AlertDialogTrigger>
                  <AlertDialogContent appearance="customer" className={cartDialogMotion}>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove {item.templateName}?</AlertDialogTitle>
                      <AlertDialogDescription>This saved ring will be removed from your guest cart.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep ring</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" disabled={cartLocked || stale}
                        onClick={() => void change({ kind: "remove", item })}>Remove ring</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              {editor && (
                <div id={editorId} className="mt-4">
                  {editor.phase === "loading" && <p role="status" className="text-sm">Loading current size…</p>}
                  {editor.phase === "error" && (
                    <>
                      <p role="alert" className="text-sm text-customer-error">{editor.message}</p>
                      <button type="button" className={`mt-3 ${cartButton}`} disabled={cartLocked}
                        onClick={() => editor.refreshCart ? void load("current") : void openSize(item.draftId)}>
                        {editor.refreshCart ? "Refresh guest cart" : "Retry size lookup"}
                      </button>
                    </>
                  )}
                  {editor.phase === "ready" && (
                    <form onSubmit={(event) => saveSize(event, item.draftId)} method="post">
                      <fieldset disabled={cartLocked} className="flex min-w-0 flex-wrap items-end gap-3">
                        <label className="grid max-w-full gap-1 text-sm font-semibold">
                          Target size
                          <input
                            className="w-28 max-w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring-primary"
                            name="targetSize" type="number" step="any" inputMode="decimal"
                            defaultValue={editor.item.targetSize} required
                          />
                        </label>
                        <button type="submit" className={cartButton}>Save size</button>
                      </fieldset>
                    </form>
                  )}
                </div>
              )}
              <CartSharing scope="guest" draftId={item.draftId} disabled={cartLocked || stale || Boolean(editor)}
                onCopy={canEdit ? () => void change({ kind: "duplicate", item }) : undefined} />
            </CartItemCard>
          );
        }) : <EmptyCart />)}
        {!items.length && ticket && <div className="mx-auto max-w-96">{ticket}</div>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && (<>
        <CartSummary selected={selected} total={total} disabled={cartLocked || stale}>
          <button type="button" disabled={cartLocked} className={cartAction} onClick={() => void load("current")}>Refresh cart</button>
          {items.length > 0 && (
            <AlertDialog key={state.cart.id}>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={cartLocked || stale}
                  className={cartAction}>
                  Empty guest cart
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent appearance="customer" className={cartDialogMotion}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Empty your guest cart?</AlertDialogTitle>
                  <AlertDialogDescription>All rings in this cart will be removed.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep rings</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" disabled={cartLocked}
                    onClick={() => void change({ kind: "abandon", cartId: state.cart.id })}>
                    Empty cart
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CartSummary>
        {ticket}
      </>)}
    />
  );
}

function EditCartLink({ draftId, scope, disabled }: { draftId: string; scope: "account" | "guest"; disabled: boolean }) {
  return disabled ? <button type="button" disabled className={editButton}>Edit design</button> :
    <Link href={`/design/edit/${draftId}?scope=${scope}`} className={editButton}>Edit design</Link>;
}

function CartPriceNote({ price, inStock }: { price?: CartPrice; inStock?: boolean }) {
  const outOfStock = price?.issues?.some(({ code }) => code === "OUT_OF_STOCK") || (inStock === false && !price?.isValid);
  if (!outOfStock && (!price || price.isValid)) return null;
  return <p className={cn("mt-2 text-sm", outOfStock ? "text-customer-error" : "text-customer-warning")} role="status">
    {outOfStock ? "The saved material or gemstone is out of stock. Edit your design to choose another one."
      : price?.unavailable ? "Couldn’t check the latest estimate. We’ll check again at checkout."
        : price?.issues?.some(({ code }) => code === "PRICE_CHANGED") ? "The estimate changed. Open Edit design to review it."
          : "This ring’s current estimate is unavailable."}
  </p>;
}

function CartSharing({ scope, draftId, disabled, onCopy, copying }: {
  scope: "account" | "guest"; draftId: string; disabled: boolean; onCopy?: () => void; copying?: boolean;
}) {
  return <details className="min-w-0">
    <summary className={cn(customerUi.disclosure, "w-fit px-2 text-customer-muted")}>
      More options
    </summary>
    {onCopy && <button type="button" className={cartAction} disabled={disabled} onClick={onCopy}>
      {copying ? "Duplicating ring…" : "Duplicate"}
    </button>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <DesignCodeActions scope={scope} draftId={draftId} disabled={disabled} purpose="PREVIEW_LINK" />
      <DesignCodeActions scope={scope} draftId={draftId} disabled={disabled} />
    </div>
  </details>;
}

function StudioCartFeedback() {
  const issue = studioCartError();
  return issue ? <p role="alert" className="rounded-xl border border-ring-accent/35 bg-white/60 p-4 text-sm text-ring-primary">{issue}</p> : null;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <li className="min-w-0 wrap-anywhere"><span className="sr-only">{label} </span>{label === "Size" ? `Size ${value}` : label === "Gemstones" ? `${value} ${value === "1" ? "gemstone" : "gemstones"}` : label === "Digital Memory" ? "Digital Memory" : value}</li>;
}
