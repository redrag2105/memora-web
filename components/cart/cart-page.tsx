"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight, Bookmark, Pencil } from "lucide-react";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { canSelectAccountRing, cartCheckoutBlock, displayedCartEstimate, selectAllState, selectedCartEstimate } from "@/lib/catalog/cart-selection";
import { CartError, CartLayout, CartSkeleton, CartSummary, EmptyCart, cartAction } from "@/components/cart/cart-layout";
import { CartItemOptions, CartSelection } from "@/components/cart/cart-controls";
import { CartItemCard } from "@/components/cart/cart-item-card";
import { ringPhysicalDetails } from "@/components/cart/cart-product";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { canEditPlainGuestDraft } from "@/lib/catalog/guest-cart";
import { DesignCodeTicket } from "@/components/cart/design-code-ticket";
import { useAccountCart } from "@/components/cart/use-account-cart";
import { useCartPrices, type CartPrice } from "@/components/cart/use-cart-prices";
import { cartSelectionHref } from "@/lib/catalog/studio-retail";
import { guestOrderSyncHref } from "@/lib/guest-order-sync";
import { accountSignInHref } from "@/lib/account-destination";
import { guestCartPendingLabels, useGuestCart } from "@/components/cart/use-guest-cart";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateTime } from "@/lib/formatters";
import { PriceAmount } from "@/components/ui/price-amount";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { studioCartError } from "@/components/shop/designer/studio-cart-add";
import { largeCartEditReturnHref, orderCheckoutCapabilityIssue, orderSelectionLimit } from "@/lib/catalog/order-selection";
import { rememberLargeCartEditSelection } from "@/lib/catalog/cart-edit-selection";
import { selectedCartBillItems } from "./cart-bill-items";
import { GuestCartTransfer } from "./guest-cart-transfer";

const cartButton = buttonVariants({ variant: "customer-secondary", size: "customer" });
const editButton = cartAction;

const subscribeToHydration = () => () => {};

const accountPackageName = { NONE: "No engraving", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };

function ringServices(personalization?: string, memory?: boolean, care?: string) {
  return [personalization, memory ? "Digital Memory and WebAR" : "", care].filter((label): label is string => Boolean(label));
}

export function CartPage({ phonePreview, multiRingEnabled }: { phonePreview: boolean; multiRingEnabled: boolean }) {
  // Studio can warm the client Cart cache before this route hydrates.
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const { state, refresh, refreshing, claim, claiming, changeRing, changing, feedback, selected,
    toggleSelection, selectAll, clearSelection, removeRings, previewPrice } = useAccountCart();
  const items = state.phase === "ready" ? state.account.cart.items : [];
  const { prices, pending: priceRequests } = useCartPrices(items.filter(({ reviewKey }) => reviewKey).map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  if (!hydrated || state.phase === "loading") return <CartSkeleton />;
  if (state.phase === "signed-out") return <LiveCart canSignIn phonePreview={phonePreview} multiRingEnabled={multiRingEnabled} />;

  const guest = state.phase === "ready" ? state.guest : null;
  const cartLocked = refreshing || claiming || changing !== null;
  const estimateBlocked = cartLocked || feedback?.error;
  const billItems = selectedCartBillItems(selected, items, prices);
  const selectedTotal = selectedCartEstimate(selected, billItems, {});
  const blocker = cartCheckoutBlock(selected, items.map((item) => ({ ...item, canCheckout: Boolean(item.reviewKey) })), prices, selectedTotal)
    ?? orderCheckoutCapabilityIssue(selected.length, multiRingEnabled);
  const selectable = items.filter(({ draftId, reviewKey, inStock }) => reviewKey && (prices[draftId]?.isValid || inStock !== false && (!prices[draftId] || prices[draftId]?.unavailable)));
  const checked = selectAllState(selected, selectable);
  const removableCount = items.filter((item) => item.removeKey && selected.includes(item.draftId)).length;
  const ticket = state.phase === "ready" &&
    <DesignCodeTicket scope="account" disabled={Boolean(estimateBlocked)} onSaved={(id) => void refresh(id)} />;
  return (
    <CartLayout
      count={state.phase === "ready" ? items.length : undefined}
      busy={cartLocked}
      toolbar={state.phase === "ready" && items.length > 0 &&
        <CartSelection scope="account" selected={selected} selectable={selectable.length > 0 || selected.length > 0} checked={checked}
          toggleAll={checked === true ? clearSelection : () => selectAll(selectable.map(({ draftId }) => draftId))}
          removableCount={removableCount} remove={removeRings} removing={changing === "remove"}
          locked={cartLocked} stale={Boolean(feedback?.error)} />}
      items={<>
        {state.phase === "error" && <CartError message={state.access ? state.message : undefined}>
          <button type="button" className={cartButton} onClick={() => void refresh()}>Try again</button>
        </CartError>}
        {state.phase === "ready" && <>
          <StudioCartFeedback />
          {feedback && <p ref={feedbackRef} tabIndex={feedback.focus ? -1 : undefined}
            role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-customer-error")}>{feedback.message}</p>}
          {feedback?.needsGuestSync && <Link href={guestOrderSyncHref("/cart")} className={cartAction}>Sync guest orders</Link>}
          {feedback?.error && !feedback.needsGuestSync && <button type="button" className={cartAction} disabled={cartLocked}
            onClick={() => void refresh()}>Retry cart check</button>}
          {refreshing && <p role="status" className="text-sm text-customer-muted">Refreshing your cart…</p>}
          {changing && <p role="status" className="text-sm text-customer-muted">
            {changing === "remove" ? "Removing rings…" : "Duplicating ring…"}
          </p>}
          {claiming && <p role="status" className="text-sm">Moving guest rings and checking your carts…</p>}
          {state.guestError && <p role="status" className="text-sm text-ring-primary/75">{state.guestError}</p>}
          {guest?.revision && <GuestCartTransfer count={guest.items.length}>
            <p className="mt-2 text-sm text-shop-muted">Move all eligible rings from this guest cart to your account. Estimates may update.</p>
            <ul className="mt-4 divide-y divide-ring-primary/10">
              {guest.items.map((item, index) => <li key={index} className="flex items-center gap-3 py-2 text-sm">
                <ConfiguredDesignThumbnail design={item.preview} className="w-12" />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="min-w-0 wrap-anywhere">{item.templateName} · {item.materialName} · Size {item.targetSize}</span>
                  <PriceAmount amount={item.estimatedPrice > 0 ? item.estimatedPrice : null} fallback="Estimate unavailable" variant="total" />
                </div>
              </li>)}
            </ul>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className={cn("mt-3", cartButton)} disabled={cartLocked || feedback?.error}>Move guest rings</button>
              </AlertDialogTrigger>
              <AlertDialogContent appearance="customer" className="wrap-anywhere">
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
          </GuestCartTransfer>}
          {items.length ? items.map((item) => {
            const selectedItem = selected.includes(item.draftId);
            const price = prices[item.draftId];
            return <CartItemCard key={item.draftId} name={item.templateName} preview={item.preview}
              price={displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice)}
              selected={selectedItem} onToggle={canSelectAccountRing(item) ? () => toggleSelection(item.draftId) : undefined}
              disableToggle={cartLocked} checkoutUnavailable={!item.reviewKey}
              physical={ringPhysicalDetails(item.materialName, item.targetSize, item.gemstoneCount)}
              services={ringServices(accountPackageName[item.personalizationPackage], item.memoryEnabled,
                item.hasMaintenance ? (item.maintenancePlan ? retailCarePlanLabel : "Care plan included") : undefined)}
              actions={<>
                <EditCartLink scope="account" cartId={state.account.cart.id} draftId={item.draftId}
                  selected={selected} disabled={Boolean(estimateBlocked)} />
                <CartItemOptions scope="account" draftId={item.draftId} name={item.templateName} disabled={Boolean(estimateBlocked)}
                  duplicate={item.duplicateKey ? () => void changeRing("copy", item.draftId) : undefined}
                  remove={item.removeKey ? () => void changeRing("remove", item.draftId) : undefined} />
              </>}
            >
              <CartPriceNote price={price} inStock={item.inStock} />
            </CartItemCard>;
          }) : !guest?.revision && <EmptyCart />}
          {!items.length && <div className="mx-auto max-w-96">{ticket}</div>}
        </>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && <>
        <CartSummary selected={selected} items={billItems} total={selectedTotal} preview={phonePreview} blocker={blocker} disabled={Boolean(estimateBlocked)} bagCount={items.length}
          savedEstimate={selected.some((id) => prices[id]?.unavailable)}
          checking={selected.some((id) => priceRequests.includes(id))} />
        {ticket}
      </>}
    />
  );
}

function LiveCart({ canSignIn = false, phonePreview, multiRingEnabled }: {
  canSignIn?: boolean; phonePreview: boolean; multiRingEnabled: boolean;
}) {
  const {
    state, pending, feedback, selected, sizeEditor, load, refreshing, refreshFailed, change, openSize, closeSize, saveSize,
    previewPrice, toggleSelection, selectAll, clearSelection, removeRings,
  } = useGuestCart(true);
  const items = state.phase === "ready" ? state.cart.items : [];
  const expiresAt = state.phase === "ready" ? state.cart.expiresAt : undefined;
  const { prices, pending: priceRequests } = useCartPrices(items.map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  const billItems = selectedCartBillItems(selected, items, prices);
  const total = selectedCartEstimate(selected, billItems, {});
  const blocker = cartCheckoutBlock(selected, items.map((item) => ({ ...item, canCheckout: true })), prices, total)
    ?? orderCheckoutCapabilityIssue(selected.length, multiRingEnabled);
  const selectable = items.filter(({ draftId, inStock }) => prices[draftId]?.isValid || inStock !== false && (!prices[draftId] || prices[draftId]?.unavailable));
  const checked = selectAllState(selected, selectable);
  const cartLocked = refreshing || pending !== null || sizeEditor?.phase === "loading";
  const stale = refreshFailed || Boolean(feedback?.error);
  if (state.phase === "loading") return <CartSkeleton guest />;
  const ticket = state.phase === "ready" &&
    <DesignCodeTicket scope="guest" disabled={cartLocked || stale} onSaved={(id) => void load("current", id)} />;

  return (
    <CartLayout
      count={state.phase === "ready" ? items.length : undefined}
      busy={cartLocked}
      notice={items.length > 0 && (canSignIn || expiresAt) && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-b border-customer-border/30 bg-ring-background-warm/60 px-3 py-2 text-sm sm:px-4">
        <div className="flex min-w-0 items-start gap-3 py-1">
          <Bookmark aria-hidden className="mt-0.5 size-4 shrink-0 text-customer-warning" />
          <div className="min-w-0 space-y-0.5">
            {canSignIn && <p className="font-semibold">Keep your designs for later</p>}
            {expiresAt && <p className="text-customer-muted">Guest cart saved until <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.</p>}
          </div>
        </div>
        {canSignIn && <Link href={accountSignInHref(cartSelectionHref(selected))} className={cartAction}>
          Sign in <ArrowRight aria-hidden size={16} />
        </Link>}
      </div>}
      toolbar={state.phase === "ready" && items.length > 0 &&
        <CartSelection key={state.cart.id} scope="guest" selected={selected} selectable={selectable.length > 0 || selected.length > 0} checked={checked}
          toggleAll={checked === true ? clearSelection : () => selectAll(selectable.map(({ draftId }) => draftId))} removableCount={selected.length}
          remove={removeRings} removing={pending === "bulkRemove" || pending === "remove"}
          locked={cartLocked} stale={stale}
          clear={() => void change({ kind: "abandon", cartId: state.cart.id })} />}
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
        {state.phase === "ready" && stale && <button type="button" className={cartAction} disabled={cartLocked}
          onClick={() => void load("current")}>Retry cart check</button>}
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
              preview={item.preview}
              price={displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice)}
              selected={selectedItem}
              disableToggle={cartLocked}
              onToggle={() => toggleSelection(item.draftId)}
              physical={ringPhysicalDetails(item.materialName, item.targetSize, gemstoneCount)}
              services={ringServices(packageName, item.configuration?.memoryEnabled, item.maintenancePlan ? retailCarePlanLabel : undefined)}
              actions={<>
                {!editor && item.updatedAt && <EditCartLink scope="guest" cartId={state.cart.id} draftId={item.draftId}
                  selected={selected} disabled={cartLocked || stale} />}
                {canEdit && !item.updatedAt && <button type="button" className={editButton} aria-expanded={Boolean(editor)} aria-controls={editor ? editorId : undefined}
                  disabled={stale || pending !== null || (cartLocked && !editor)} onClick={() => editor ? closeSize() : void openSize(item.draftId)}>
                  {editor ? "Cancel size edit" : "Edit size"}
                </button>}
                <CartItemOptions scope="guest" draftId={item.draftId} name={item.templateName} disabled={cartLocked || stale}
                  sharingDisabled={Boolean(editor)}
                  duplicate={canEdit && !editor ? () => void change({ kind: "duplicate", item }) : undefined}
                  remove={() => void change({ kind: "remove", item })} />
              </>}
            >
              <CartPriceNote price={price} inStock={item.inStock} />
              {editor && (
                <div id={editorId} className="mt-4">
                  {editor.phase === "loading" && <p role="status" className="text-sm">Loading current size…</p>}
                  {editor.phase === "error" && (
                    <>
                      <p role="alert" className="text-sm text-customer-error">{editor.message}</p>
                      <button type="button" className={`mt-3 ${cartButton}`} disabled={cartLocked}
                        onClick={() => editor.refreshCart ? void load("current") : void openSize(item.draftId)}>
                        {editor.refreshCart ? "Retry cart check" : "Retry size lookup"}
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
            </CartItemCard>
          );
        }) : <EmptyCart />)}
        {!items.length && ticket && <div className="mx-auto max-w-96">{ticket}</div>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && (<>
        <CartSummary selected={selected} items={billItems} total={total} preview={phonePreview} blocker={blocker} disabled={cartLocked || stale} bagCount={items.length}
          savedEstimate={selected.some((id) => prices[id]?.unavailable)}
          checking={selected.some((id) => priceRequests.includes(id))} />
        {ticket}
      </>)}
    />
  );
}

function EditCartLink({ draftId, scope, cartId, selected, disabled }: {
  draftId: string; scope: "account" | "guest"; cartId?: string; selected: readonly string[]; disabled: boolean;
}) {
  const restoreLocally = selected.length > orderSelectionLimit;
  const from = restoreLocally ? largeCartEditReturnHref : cartSelectionHref(selected);
  return disabled ? <button type="button" disabled className={editButton}>Edit design</button> :
    <Link href={`/design/edit/${draftId}?${new URLSearchParams({ scope, from })}`} className={editButton}
      onClick={restoreLocally ? () => rememberLargeCartEditSelection({ scope, cartId }, selected) : undefined}>
      <Pencil aria-hidden className="size-3.5" /> Edit design
    </Link>;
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


function StudioCartFeedback() {
  const issue = studioCartError();
  return issue ? <p role="alert" className="rounded-xl border border-ring-accent/35 bg-white/60 p-4 text-sm text-ring-primary">{issue}</p> : null;
}
