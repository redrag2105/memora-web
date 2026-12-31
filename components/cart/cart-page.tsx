"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowUpRight, Bookmark, ArrowDownUp, ChevronLeft, ChevronRight } from "lucide-react";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { canSelectAccountRing, cartCheckoutBlock, selectAllState, selectedCartEstimate } from "@/lib/catalog/cart-selection";
import { CartError, CartLayout, CartSkeleton, CartSummary, EmptyCart, cartAction } from "@/components/cart/cart-layout";
import { CartItemMenu, RemoveRings, CartSelection } from "@/components/cart/cart-controls";
import { CartItemCard } from "@/components/cart/cart-item-card";
import { ringPhysicalDetails } from "@/components/cart/cart-product";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { canEditPlainGuestDraft } from "@/lib/catalog/guest-cart";
import { useAccountCart } from "@/components/cart/use-account-cart";
import { useCartPrices, type CartPrice } from "@/components/cart/use-cart-prices";
import { cartSelectionHref } from "@/lib/catalog/studio-retail";
import { guestOrderSyncHref } from "@/lib/guest-order-sync";
import { accountSignInHref } from "@/lib/account-destination";
import { guestCartPendingLabels, useGuestCart } from "@/components/cart/use-guest-cart";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { formatDateTime } from "@/lib/formatters";
import { PriceAmount } from "@/components/ui/price-amount";
import { buttonVariants } from "@/components/ui/button";
import bagStyle from "./shopping-bag.module.css";
import { cn } from "@/lib/utils";
import { studioCartError } from "@/components/shop/designer/studio-cart-add";
import { largeCartEditReturnHref, orderCheckoutCapabilityIssue, orderSelectionLimit } from "@/lib/catalog/order-selection";
import { rememberLargeCartEditSelection } from "@/lib/catalog/cart-edit-selection";
import { cartItemEstimate, selectedCartBillItems } from "./cart-bill-items";
import { GuestCartTransfer } from "./guest-cart-transfer";
import { useCartSnapshot } from "@/components/ui/use-cart-badge";

const cartButton = buttonVariants({ variant: "customer-secondary", size: "customer" });
const editButton = bagStyle.edit;
const cartPageSize = 5;

function useCartPage<T extends { draftId: string; updatedAt?: string; templateName: string }>(source: readonly T[], cartId?: string) {
  const dated = source.every(item => item.updatedAt);
  const [sort, setSort] = useState("");
  const items = source.toSorted((a, b) => {
    if (sort === "name") return a.templateName.localeCompare(b.templateName);
    if (!dated || !a.updatedAt || !b.updatedAt) return 0;
    const difference = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    return sort === "old" ? -difference : difference;
  });
  const target = useSearchParams().get("item");
  const [view, setView] = useState<{ cartId?: string; target: string | null; page: number }>();
  const pageCount = Math.max(1, Math.ceil(items.length / cartPageSize));
  const targetIndex = target ? items.findIndex(({ draftId }) => draftId === target) : -1;
  const requested = view && view.cartId === cartId && view.target === target
    ? view.page : Math.floor(Math.max(targetIndex, 0) / cartPageSize) + 1;
  const page = Math.min(pageCount, requested);
  const offset = (page - 1) * cartPageSize;
  const activeTarget = targetIndex >= offset && targetIndex < offset + cartPageSize ? target : null;
  const lastFocused = useRef<string | null>(null);
  useEffect(() => {
    if (!target) lastFocused.current = null;
    if (!cartId || !activeTarget) return;
    const key = `${cartId}:${activeTarget}`;
    if (lastFocused.current === key) return;
    const row = document.getElementById(`bag-item-${activeTarget}`);
    if (!row) return;
    lastFocused.current = key;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "nearest" });
  }, [activeTarget, cartId, target]);
  return {
    visible: items.slice(offset, offset + cartPageSize), offset, count: items.length, sort, dated,
    sortBy(next: string) { setSort(next); setView({ cartId, target, page: 1 }); },
    page, pageCount, activeTarget, missingTarget: Boolean(cartId && target && targetIndex === -1),
    change: (next: number) => setView({ cartId, target, page: next }),
  };
}

function CartPages({ page, pageCount, change, offset, count, sort, sortBy, dated }: ReturnType<typeof useCartPage>) {
  return <>
    {pageCount > 1 && <nav className={bagStyle.pager} aria-label="Shopping bag pages">
      <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => change(page - 1)}>
        <ChevronLeft size={18} aria-hidden />
      </button>
      <span aria-live="polite">{offset + 1}–{Math.min(count, offset + cartPageSize)} of {count}</span>
      <button type="button" aria-label="Next page" disabled={page === pageCount} onClick={() => change(page + 1)}>
        <ChevronRight size={18} aria-hidden />
      </button>
    </nav>}
    {count > 1 && <label className={bagStyle.sort}>
      <ArrowDownUp size={18} aria-hidden />
      <select aria-label="Sort rings" value={sort} onChange={e => sortBy(e.target.value)}>
        <option value="">{dated ? "Newest first" : "Bag order"}</option>
        {dated && <option value="old">Oldest first</option>}
        <option value="name">Ring name</option>
      </select>
    </label>}
  </>;
}

const subscribeToHydration = () => () => {};

const accountPackageName = { NONE: "No engraving", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };

function ringServices(personalization?: string, memory?: boolean, care?: string) {
  return [personalization, memory ? "Digital Memory and WebAR" : "", care].filter((label): label is string => Boolean(label));
}

export function CartPage({ phonePreview, multiRingEnabled }: { phonePreview: boolean; multiRingEnabled: boolean }) {
  const bag = useCartSnapshot();
  // Studio can warm the client Cart cache before this route hydrates.
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const { state, refresh, refreshing, claim, claiming, changeRing, changing, feedback, selected,
    toggleSelection, selectAll, clearSelection, removeRings, previewPrice } = useAccountCart();
  const items = state.phase === "ready" ? state.account.cart.items : [];
  const pages = useCartPage(items, state.phase === "ready" ? state.account.cart.id : undefined);
  const bagCount = state.phase === "ready" && bag.value?.scope === "account" && bag.value.cart.cart.id === state.account.cart.id
    ? bag.ids?.length ?? items.length : items.length;
  const { prices, pending: priceRequests, retry } = useCartPrices(items.filter(({ reviewKey }) => reviewKey).map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moveTrigger = useRef<HTMLButtonElement>(null);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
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
  const single = selected.length === 1 ? items.find(item => item.draftId === selected[0]) : undefined;
  const selectable = items.filter(({ draftId, reviewKey, inStock }) => reviewKey && (prices[draftId]?.isValid || inStock !== false && (!prices[draftId] || prices[draftId]?.unavailable)));
  const checked = selectAllState(selected, selectable);
  const removableCount = items.filter((item) => item.removeKey && selected.includes(item.draftId)).length;
  return (
    <CartLayout
      headingRef={headingRef}
      count={bagCount}
      busy={cartLocked}
      toolbar={state.phase === "ready" && items.length > 0 &&
        <CartSelection items={items} navigation={<CartPages {...pages} />} selected={selected} selectable={selectable.length > 0 || selected.length > 0} checked={checked}
          toggleAll={checked === true ? clearSelection : () => selectAll(selectable.map(({ draftId }) => draftId))}
          menu={single && <CartItemMenu key={single.draftId} scope="account" ring={single} disabled={Boolean(estimateBlocked)}
            duplicate={single.duplicateKey && !single.quote ? () => void changeRing("copy", single.draftId) : undefined} />}
          removableCount={removableCount} remove={removeRings} removing={changing === "remove"}
          locked={cartLocked} stale={Boolean(feedback?.error)} />}
      items={<>
        {state.phase === "error" && <CartError message={state.access ? state.message : undefined}>
          <button type="button" className={cartButton} onClick={() => void refresh()}>Try again</button>
        </CartError>}
        {state.phase === "ready" && <>
          <StudioCartFeedback />
          {feedback && <p ref={feedbackRef} tabIndex={feedback.focus || feedback.error ? -1 : undefined}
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
            <button ref={moveTrigger} type="button" className={cn("mt-3", cartButton)}
              disabled={cartLocked || feedback?.error} aria-haspopup="dialog" onClick={() => setConfirmingTransfer(true)}>Move guest rings</button>
          </GuestCartTransfer>}
          <StandardConfirmation open={confirmingTransfer} onOpenChange={setConfirmingTransfer}
            title="Move guest rings to your account?"
            description="All eligible rings will move to your signed-in account. Any remaining rings will stay in the guest cart."
            cancelLabel="Cancel" confirmLabel="Move rings" disabled={!guest?.revision || cartLocked || Boolean(feedback?.error)}
            failureMessage={feedback?.message ?? "We could not confirm the transfer. Review the current cart before trying again."}
            onConfirm={claim}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              (feedback?.error ? feedbackRef.current : moveTrigger.current ?? headingRef.current)?.focus({ preventScroll: true });
            }} />
          {items.length ? pages.visible.map((item) => {
            const selectedItem = selected.includes(item.draftId);
            const price = prices[item.draftId];
            return <CartItemCard key={item.draftId} draftId={item.draftId} targeted={item.draftId === pages.activeTarget} name={item.templateName} updatedAt={item.updatedAt} quote={item.quote} preview={item.preview}
              price={cartItemEstimate(item, price)}
              selected={selectedItem} onToggle={canSelectAccountRing(item) ? () => toggleSelection(item.draftId) : undefined}
              disableToggle={cartLocked} checkoutUnavailable={!item.reviewKey}
              physical={ringPhysicalDetails(item.materialName, item.targetSize, item.gemstoneCount)}
              services={ringServices(accountPackageName[item.personalizationPackage], item.memoryEnabled,
                item.hasMaintenance ? (item.maintenancePlan ? retailCarePlanLabel : "Care plan included") : undefined)}
              actions={!item.quote && <EditCartLink scope="account" cartId={state.account.cart.id} draftId={item.draftId}
                  selected={selected} disabled={Boolean(estimateBlocked)} />}
              options={item.removeKey && <RemoveRings rings={[item]} disabled={Boolean(estimateBlocked)}
                  onRemove={() => changeRing("remove", item.draftId)} />}
            >
              <CartPriceNote price={price} inStock={item.inStock} />
            </CartItemCard>;
          }) : !guest?.revision && <EmptyCart />}

          {pages.missingTarget && <p role="status" className="mt-3 text-sm">This ring is no longer available in your bag.</p>}
        </>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && <>
        <CartSummary selected={selected} items={billItems} total={selectedTotal} preview={phonePreview} blocker={blocker} disabled={Boolean(estimateBlocked)}
          retryPrices={retry}
          savedEstimate={selected.some((id) => prices[id]?.unavailable)}
          checking={selected.some((id) => priceRequests.includes(id))} />
      </>}
    />
  );
}

function LiveCart({ canSignIn = false, phonePreview, multiRingEnabled }: {
  canSignIn?: boolean; phonePreview: boolean; multiRingEnabled: boolean;
}) {
  const bag = useCartSnapshot();
  const {
    state, pending, feedback, selected, sizeEditor, load, refreshing, refreshFailed, change, openSize, closeSize, saveSize,
    previewPrice, toggleSelection, selectAll, clearSelection, removeRings,
  } = useGuestCart(true);
  const items = state.phase === "ready" ? state.cart.items : [];
  const pages = useCartPage(items, state.phase === "ready" ? state.cart.id : undefined);
  const bagCount = state.phase === "ready" && bag.value?.scope === "guest" && bag.value.cart.id === state.cart.id
    ? bag.ids?.length ?? items.length : items.length;
  const expiresAt = state.phase === "ready" ? state.cart.expiresAt : undefined;
  const { prices, pending: priceRequests, retry } = useCartPrices(items.map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  const billItems = selectedCartBillItems(selected, items, prices);
  const total = selectedCartEstimate(selected, billItems, {});
  const blocker = cartCheckoutBlock(selected, items.map((item) => ({ ...item, canCheckout: true })), prices, total)
    ?? orderCheckoutCapabilityIssue(selected.length, multiRingEnabled);
  const single = selected.length === 1 ? items.find(item => item.draftId === selected[0]) : undefined;
  const selectable = items.filter(({ draftId, inStock }) => prices[draftId]?.isValid || inStock !== false && (!prices[draftId] || prices[draftId]?.unavailable));
  const checked = selectAllState(selected, selectable);
  const cartLocked = refreshing || pending !== null || sizeEditor?.phase === "loading";
  const stale = refreshFailed || Boolean(feedback?.error);
  if (state.phase === "loading") return <CartSkeleton guest />;

  return (
    <CartLayout
      count={bagCount}
      busy={cartLocked}
      notice={items.length > 0 && (canSignIn || expiresAt) && <div className={bagStyle.guest}>
        <div className="flex min-w-0 items-start gap-3 py-1">
          <Bookmark aria-hidden className="mt-0.5 size-4 shrink-0 text-customer-warning" />
          <div className="min-w-0 space-y-0.5">
            {canSignIn && <p className="font-semibold">Guest bag</p>}
            {expiresAt && <p className="text-customer-muted">Saved until <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.</p>}
          </div>
        </div>
        {canSignIn && <Link href={accountSignInHref(cartSelectionHref(selected))} className={cartAction}>
          Sign in
        </Link>}
      </div>}
      toolbar={state.phase === "ready" && items.length > 0 &&
        <CartSelection items={items} navigation={<CartPages {...pages} />} key={state.cart.id} selected={selected} selectable={selectable.length > 0 || selected.length > 0} checked={checked}
          toggleAll={checked === true ? clearSelection : () => selectAll(selectable.map(({ draftId }) => draftId))} removableCount={selected.length}
          remove={removeRings} removing={pending === "bulkRemove" || pending === "remove"}
          menu={single && !sizeEditor && <CartItemMenu key={single.draftId} scope="guest" ring={single} disabled={cartLocked || stale}
            duplicate={canEditPlainGuestDraft(single) ? () => void change({ kind: "duplicate", item: single }) : undefined} />}
          locked={cartLocked} stale={stale}
          clear={() => change({ kind: "abandon", cartId: state.cart.id })} />}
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
        {state.phase === "ready" && (items.length ? pages.visible.map((item) => {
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
              draftId={item.draftId} targeted={item.draftId === pages.activeTarget}
              name={item.templateName}
              preview={item.preview} updatedAt={item.updatedAt}
              price={cartItemEstimate(item, price)}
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
              </>}
              options={<RemoveRings rings={[item]} disabled={cartLocked || stale} onRemove={() => change({ kind: "remove", item })} />}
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

        {pages.missingTarget && <p role="status" className="mt-3 text-sm">This ring is no longer available in your bag.</p>}
      </>}
      summary={state.phase === "ready" && items.length > 0 && (<>
        <CartSummary selected={selected} items={billItems} total={total} preview={phonePreview} blocker={blocker} disabled={cartLocked || stale}
          retryPrices={retry}
          savedEstimate={selected.some((id) => prices[id]?.unavailable)}
          checking={selected.some((id) => priceRequests.includes(id))} />
      </>)}
    />
  );
}

function EditCartLink({ draftId, scope, cartId, selected, disabled }: {
  draftId: string; scope: "account" | "guest"; cartId?: string; selected: readonly string[]; disabled: boolean;
}) {
  const restoreLocally = selected.length > orderSelectionLimit;
  const from = restoreLocally ? largeCartEditReturnHref : cartSelectionHref(selected);
  const label = scope === "guest" ? "Edit options" : "Open in Studio";
  const className = editButton;
  return disabled ? <button type="button" disabled className={className}>{label}</button> :
    <Link href={`/design/edit/${draftId}?${new URLSearchParams({ scope, from })}`} className={className}
      onClick={restoreLocally ? () => rememberLargeCartEditSelection({ scope, cartId }, selected) : undefined}>
      {label} <ArrowUpRight aria-hidden size={16} />
    </Link>;
}

function CartPriceNote({ price, inStock }: { price?: CartPrice; inStock?: boolean }) {
  const outOfStock = price?.issues?.some(({ code }) => code === "OUT_OF_STOCK") || (inStock === false && !price?.isValid);
  if (!outOfStock && (!price || price.isValid)) return null;
  return <p className={cn("mt-2 text-sm", outOfStock ? "text-customer-error" : "text-customer-warning")} role="status">
    {outOfStock ? "The saved material or gemstone is out of stock. Edit your design to choose another one."
      : price?.unavailable ? "Couldn’t check the latest estimate. Check the price again or deselect this ring."
        : price?.issues?.some(({ code }) => code === "PRICE_CHANGED") ? "The estimate changed. Open the ring in Studio to review it."
          : "This ring’s current estimate is unavailable."}
  </p>;
}


function StudioCartFeedback() {
  const issue = studioCartError();
  return issue ? <p role="alert" className="rounded-xl border border-ring-accent/35 bg-white/60 p-4 text-sm text-ring-primary">{issue}</p> : null;
}
