"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { RingBenefitSummary } from "@/components/shop/ring-benefit-summary";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  Pencil,
  ShoppingBag,
  Smartphone,
  Trash2,
} from "lucide-react";
import { AccountFooter } from "@/components/account/account-footer";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { CartCheckoutQuotePreview } from "@/components/cart/cart-checkout-quote";
import { CartPlaceOrder } from "@/components/cart/cart-place-order";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { canEditPlainGuestDraft } from "@/lib/catalog/guest-cart";
import { DesignCodeActions } from "@/components/cart/design-code-actions";
import { DesignCodePreview } from "@/components/cart/design-code-preview";
import { useAccountCart } from "@/components/cart/use-account-cart";
import { guestCartCheckIssueLabels, guestCartPendingLabels, useGuestCart } from "@/components/cart/use-guest-cart";
import { useStorefrontMode } from "@/components/shared/storefront-mode-provider";
import { CartSyncDialog } from "@/components/shop/designer/cart-sync-dialog";
import { buildCartSyncToken } from "@/lib/prototype/cart-sync";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { CustomerLoading, CustomerState } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { Navbar } from "@/components/ui/navbar";
import { packageLabel } from "@/components/shop-3d/ring-studio-config";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  estimateCatalogDesignPrice,
  gemstoneLabel,
  materialLabel,
} from "@/lib/catalog/studio-options";
import { formatDateTime, formatVND } from "@/lib/formatters";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
  removePrototypeCartItem,
  importPrototypeCartToken,
  type PrototypeSavedCartItem,
} from "@/lib/prototype/cart";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import {
  savePrototypeOrderSelection,
  type PrototypeDesignDraft,
} from "@/lib/prototype/design-draft";
import { createPrototypeOrderId, loadPrototypeOrderById, prototypeCertifiedIssue } from "@/lib/prototype/orders";
import { useCertifiedStock } from "@/lib/prototype/use-certified-stock";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export default function CartPage() {
  const { accountEnabled, guestCartEnabled, production } = useStorefrontMode();
  if (accountEnabled) return <AccountCart guestCartEnabled={guestCartEnabled} production={production} />;
  return guestCartEnabled ? <LiveCart /> : <LocalCart />;
}

function LocalCart() {
  const router = useRouter();
  const [items, setItems] = useState<PrototypeSavedCartItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const certifiedStock = useCertifiedStock();
  const certifiedIssue = prototypeCertifiedIssue({ items: items.filter(({ id }) => selectedIds.includes(id)) }, certifiedStock);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (cancelled) return;
      const nextItems = loadPrototypeSavedCart();
      setItems(nextItems);
      setSelectedIds((current) =>
        current.filter((id) => nextItems.some((item) => item.id === id)),
      );
    };
    const importFromQr = () => {
      if (cancelled) return;
      const token = new URLSearchParams(window.location.hash.slice(1)).get(
        "sync",
      );
      if (!token) return;
      try {
        const count = importPrototypeCartToken(token);
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname + window.location.search,
        );
        toast.success(
          count
            ? `${count} ${count === 1 ? "ring added" : "rings added"} to this cart`
            : "These rings are already in your cart",
        );
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not import cart items.",
        );
      }
    };
    queueMicrotask(() => {
      importFromQr();
      refresh();
    });
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    window.addEventListener("hashchange", importFromQr);
    return () => {
      cancelled = true;
      window.removeEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
      window.removeEventListener("hashchange", importFromQr);
    };
  }, []);

  const total = useMemo(
    () =>
      items
        .filter((item) => selectedIds.includes(item.id))
        .reduce((sum, item) => {
          const product = getPrototypeProduct(item.productId);
          if (!product) return sum;
          return (
            sum +
            estimateCatalogDesignPrice(
              product.basePrice,
              item.design,
              buildStudioMaterialOptions(product.availableMaterials),
              buildStudioGemstoneOptions(product.availableGemstones),
              product.baseMaterialId,
            )
          );
        }, 0),
    [items, selectedIds],
  );

  const toggleSelection = (itemId: string) => {
    setSelectedIds((current) => {
      if (current.includes(itemId)) {
        return current.filter((id) => id !== itemId);
      }
      return [...current, itemId];
    });
  };

  const buildOrderSelection = (): {
    orderId: string;
    selection: PrototypeDesignDraft;
  } | null => {
    const selected = selectedIds
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is PrototypeSavedCartItem => Boolean(item));
    if (!selected.length || selected.length > 2) return null;
    const orderId = pendingOrderId && !loadPrototypeOrderById(pendingOrderId)
      ? pendingOrderId : createPrototypeOrderId();
    const selection: PrototypeDesignDraft = {
      id: `draft-${orderId.replace(/^order-/, "")}`,
      version: 2,
      sourcePlan: null,
      cartEntries: selected.map(({ id, addedAt }) => ({ id, addedAt })),
      updatedAt: new Date().toISOString(),
      items: selected.map((item, index) => ({
        id: `ring-${index + 1}`,
        name: getPrototypeProduct(item.productId)?.name ?? `Ring ${index + 1}`,
        design: {
          ...item.design,
          transform: { ...item.design.transform },
        },
      })),
    };
    const issue = prototypeCertifiedIssue(selection);
    if (issue) { toast.error(issue); return null; }
    setPendingOrderId(orderId);
    savePrototypeOrderSelection(orderId, selection);
    return { orderId, selection };
  };

  const goToOrder = () => {
    const order = buildOrderSelection();
    if (!order) return;
    router.push(`/orders/${encodeURIComponent(order.orderId)}`);
  };

  return (
    <CartLayout
      label="Saved locally"
      description={items.length
        ? `${items.length} ${items.length === 1 ? "ring" : "rings"} saved in this browser.`
        : undefined}
      items={items.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-2 text-sm text-customer-muted">
            <span>{selectedIds.length} selected</span>
            <button
              type="button"
              className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}
              onClick={() => setSelectedIds(selectedIds.length === items.length ? [] : items.map((item) => item.id))}
            >
              {selectedIds.length === items.length ? "Clear selection" : "Select all"}
            </button>
          </div>
          {items.map((item, index) => (
            <LocalCartItemCard
              gemstoneUnavailable={certifiedStock.has(item.design.gemstone)}
              key={item.id}
              item={item}
              index={index}
              selected={selectedIds.includes(item.id)}
              onToggle={() => toggleSelection(item.id)}
              onRemove={() => removePrototypeCartItem(item.id)}
            />
          ))}
        </>
      ) : <EmptyCart catalogHref="/collection" />}
      summary={items.length > 0 && (
        <CartSummary ringCount={selectedIds.length} total={total}>
          <button
            type="button"
            onClick={goToOrder}
            disabled={!selectedIds.length || selectedIds.length > 2 || !!certifiedIssue}
            className={summaryButton}
          >
            Go to Order <ArrowRight size={14} />
          </button>
          <p className="mt-3 text-center text-sm text-txt-inverse/80">
            {selectedIds.length > 2
              ? "An order can contain up to two rings. Select fewer to order, or sync the selection below."
              : certifiedIssue ?? "Select one or two rings to create an order."}
          </p>
          <button
            type="button"
            disabled={!selectedIds.length}
            onClick={() => setSyncToken(buildCartSyncToken(items.filter((item) => selectedIds.includes(item.id))))}
            className={cn(summarySecondary, "mt-5")}
          >
            <Smartphone size={15} /> Sync to another device
          </button>
        </CartSummary>
      )}
    >
      {syncToken ? (
        <CartSyncDialog
          itemCount={selectedIds.length}
          syncToken={syncToken}
          initialShowQr
          onClose={() => setSyncToken(null)}
        />
      ) : null}
    </CartLayout>
  );
}

const cartButton = buttonVariants({ variant: "customer-secondary", size: "customer" });
const cartDanger = buttonVariants({ variant: "customer-destructive", size: "customer" });
const deliveryCoveragePanel = customerUi.panel;
const deliveryCoverageDescription = "Check whether we deliver to an address before placing an order.";
const summaryButton = cn(
  buttonVariants({ variant: "customer-primary", size: "customer" }),
  "w-full bg-customer-accent text-ring-secondary hover:bg-ring-accent-soft active:bg-ring-accent-soft focus-visible:outline-txt-inverse",
);
const summarySecondary = cn(cartButton, "w-full border-txt-inverse/55 bg-transparent text-txt-inverse hover:bg-white/8 active:bg-white/12 focus-visible:outline-txt-inverse");
const summaryLink = cn(
  buttonVariants({ variant: "customer-tertiary", size: "customer" }),
  "mx-auto mt-2 flex w-fit px-2 text-txt-inverse decoration-txt-inverse/60 hover:bg-white/8 active:bg-white/12 focus-visible:outline-txt-inverse",
);

const accountPackageName = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };
const accountEstimateIssue = {
  PRICE_CHANGED: "The latest price differs from this ring’s saved estimate.",
  REPRICING_FAILED: "A current estimate is unavailable for this ring.",
  DRAFT_NOT_IN_CART: "This ring is no longer in your cart.",
};

function AccountCart({ guestCartEnabled, production }: { guestCartEnabled: boolean; production: boolean }) {
  const {
    state, refresh, claim, claiming, changeRing, changing, feedback, selected, review, reviewing, reviewError, toggleSelection, checkEstimates,
  } = useAccountCart();
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  if (state.phase === "signed-out") {
    if (guestCartEnabled) return <LiveCart canSignIn />;
    if (!production) return <LocalCart />;
    return <CartLayout label="Account cart" description="Sign in to view rings saved to your account." summary={null}
      items={<Link href="/profile" className={cartButton}>Sign in</Link>} />;
  }

  const items = state.phase === "ready" ? state.account.cart.items : [];
  const guest = state.phase === "ready" ? state.guest : null;
  const canCheck = items.some((item) => item.reviewKey);
  const cartLocked = claiming || reviewing || changing !== null;
  const estimateBlocked = cartLocked || reviewError?.refreshCart || feedback?.error;
  const selectedTotal = items.filter(({ draftId }) => selected.includes(draftId)).reduce((sum, item) => sum + item.estimatedPrice, 0);
  return (
    <CartLayout
      label="Account cart"
      description="Rings saved to your Memora account."
      busy={state.phase === "loading" || cartLocked}
      items={<>
        {state.phase === "loading" && <CustomerLoading>Loading account cart…</CustomerLoading>}
        {state.phase === "error" && <div className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5">
          <p role="alert" className="text-sm text-red-800">{state.message}</p>
          <button type="button" className={cn("mt-4", cartButton)} onClick={() => void refresh()}>Refresh cart</button>
        </div>}
        {state.phase === "ready" && <>
          <DesignCodePreview scope="account" disabled={cartLocked} onSaved={(id) => void refresh(id)} />
          {feedback && <p ref={feedbackRef} tabIndex={feedback.focus ? -1 : undefined}
            role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-red-800")}>{feedback.message}</p>}
          {claiming && <p role="status" className="text-sm">Moving guest rings and checking your carts…</p>}
          {state.guestError && <p role="status" className="text-sm text-ring-primary/75">{state.guestError}</p>}
          {guest?.revision && <section aria-labelledby="guest-rings-title" className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5 sm:p-6">
            <h2 id="guest-rings-title" className="font-serif text-2xl">Rings saved as a guest</h2>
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
              <AlertDialogContent appearance="customer">
                <AlertDialogHeader>
                  <AlertDialogTitle className={customerUi.sectionTitle}>Move guest rings to your account?</AlertDialogTitle>
                  <AlertDialogDescription>All eligible rings in this guest cart will move to your signed-in account. Rings that cannot be moved will stay in the guest cart.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel variant="customer-secondary" size="customer">Cancel</AlertDialogCancel>
                  <AlertDialogAction variant="customer-primary" size="customer" disabled={claiming} onClick={() => void claim()}>Move rings</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>}
          {items.length ? items.map((item, index) => {
            const selectedItem = selected.includes(item.draftId);
            const issue = review?.isValid === false ? review.issues.find(({ draftId }) => draftId === item.draftId) : undefined;
            return <CartItemCard key={item.draftId} index={index} name={item.templateName}
              price={item.estimatedPrice || null} packageName={accountPackageName[item.personalizationPackage]}
              selected={selectedItem} onToggle={item.reviewKey ? () => toggleSelection(item.draftId) : undefined}
              disableToggle={estimateBlocked || (!selectedItem && selected.length >= 2)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                <Detail label="Gemstones" value={item.gemstoneCount ? String(item.gemstoneCount) : "None"} />
                <Detail label="Ring size" value={`Size ${item.targetSize}`} />
                <Detail label="Memory" value={item.memoryEnabled ? "Included" : "Off"} />
                {item.hasMaintenance && <Detail label="Care plan" value={item.maintenancePlan ? retailCarePlanLabel : "Included"} />}
              </>}
            >
              {issue && <p className="mt-3 text-sm text-red-800">{accountEstimateIssue[issue.code]}</p>}
              <div className="flex flex-wrap gap-2">
                {item.duplicateKey && <button type="button" className={cartButton}
                  disabled={cartLocked || feedback?.error} onClick={() => void changeRing("copy", item.draftId)}>
                  {changing?.action === "copy" && changing.draftId === item.draftId ? "Duplicating ring…" : "Duplicate"}
                </button>}
                <DesignCodeActions scope="account" draftId={item.draftId} disabled={cartLocked} />
                <DesignCodeActions scope="account" draftId={item.draftId} disabled={cartLocked} purpose="PREVIEW_LINK" />
                {item.removeKey && <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button type="button" className={cartButton} disabled={cartLocked || feedback?.error}>
                      {changing?.action === "remove" && changing.draftId === item.draftId ? "Removing ring…" : "Remove"}
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent appearance="customer" className="wrap-anywhere">
                    <AlertDialogHeader>
                      <AlertDialogTitle className={customerUi.sectionTitle}>Remove this ring from your cart?</AlertDialogTitle>
                      <AlertDialogDescription>{item.templateName} · {item.materialName} · Size {item.targetSize}. Any unused Design Code for this ring will be revoked.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel variant="customer-secondary" size="customer">Keep ring</AlertDialogCancel>
                      <AlertDialogAction variant="customer-destructive" size="customer" disabled={cartLocked} onClick={() => void changeRing("remove", item.draftId)}>
                        Remove ring
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>}
              </div>
            </CartItemCard>;
          }) : <EmptyCart catalogHref="/collection/catalog" />}
          {review?.isValid && review.checkoutQuote && <CartCheckoutQuotePreview quote={review.checkoutQuote} items={items} />}
          {items.some(({ draftId, personalizationPackage }) => selected.includes(draftId) && personalizationPackage !== "NONE") &&
            <p className="text-sm text-shop-muted">
              <Link href="/privacy/biometrics" className="font-medium text-ring-primary underline underline-offset-4">
                Read the biometric policies
              </Link> for the selected personalization.
            </p>}
          {review?.isValid && !review.checkoutTicket && <OrderDeliveryAddress scope="account" panelClass={deliveryCoveragePanel}
            buttonClass={cartButton} description={deliveryCoverageDescription} />}
        </>}
      </>}
      summary={state.phase === "ready" && (
        <CartSummary ringCount={canCheck ? selected.length : items.length} allRings={!canCheck}
          total={canCheck ? review?.totalEstimatedPrice ?? (selected.length ? selectedTotal : null) : state.account.cart.totalEstimatedPrice}
          totalLabel={review?.totalEstimatedPrice ? "Latest estimate" : canCheck ? "Saved estimate" : undefined}>
          {canCheck && <button type="button" className={review?.isValid && review.checkoutTicket && review.checkoutQuote ? summarySecondary : summaryButton} disabled={!selected.length || estimateBlocked}
            onClick={() => void checkEstimates()}>
            {reviewing ? "Checking estimates…" : "Check latest estimates"} <ArrowRight size={14} />
          </button>}
          {review?.isValid && review.checkoutTicket && review.checkoutQuote &&
            <div className="mt-3">
              <CartPlaceOrder key={review.checkoutTicket} scope="account" ticket={review.checkoutTicket}
                total={review.checkoutQuote.finalTotal} buttonClass={summaryButton} disabled={Boolean(estimateBlocked)} />
            </div>}
          {items.length > 0 && <p className="mt-3 text-center text-sm text-txt-inverse/80">
            {review?.isValid && review.checkoutTicket ? "Choose store pickup or home delivery at checkout."
              : canCheck ? "Select one or two rings to check their estimates." : "A saved price is required to check an estimate."}
          </p>}
          {review && <p role="status" className="mt-3 text-center text-sm">
            {review.isValid ? `Estimate checked for the selected rings · ${formatVND(review.totalEstimatedPrice)}` :
              review.totalEstimatedPrice ? "The saved prices changed. See the notes on your selected rings." :
                "The latest total is unavailable. See the notes on your selected rings."}
          </p>}
          {reviewError && <p role="alert" className="mt-3 text-sm text-white">{reviewError.message}</p>}
          <button type="button" disabled={cartLocked} className={canCheck ? summaryLink : cn(summaryButton, "mt-4")}
            onClick={() => void refresh()}>Refresh cart</button>
        </CartSummary>
      )}
    />
  );
}

function LiveCart({ canSignIn = false }: { canSignIn?: boolean }) {
  const {
    state, pending, feedback, selected, review, sizeEditor, load, change, openSize, closeSize, saveSize,
    checkEstimates, toggleSelection,
  } = useGuestCart();
  const items = state.phase === "ready" ? state.cart.items : [];
  const expiresAt = state.phase === "ready" ? state.cart.expiresAt : undefined;
  const total = items.reduce((sum, item) => selected.includes(item.draftId) ? sum + item.estimatedPrice : sum, 0);
  const needRefresh = review?.isValid === false && review.issues.some(({ code }) => code === "DRAFT_NOT_IN_CART");
  const cartLocked = pending !== null || sizeEditor?.phase === "loading";
  const selectionNeedsAccount = items.some(({ draftId, configuration }) =>
    selected.includes(draftId) && configuration && configuration.personalizationPackage !== "NONE");

  return (
    <CartLayout
      label="Guest cart"
      description={items.length
        ? `${items.length} ${items.length === 1 ? "ring" : "rings"} saved in this guest session.`
        : "Your designed rings will appear here."}
      busy={state.phase === "loading" || pending !== null}
      items={<>
        {state.phase === "loading" && <CustomerLoading>Loading guest cart…</CustomerLoading>}
        {state.phase === "error" && (
          <div className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5">
            <p role="alert" className="text-sm text-red-800">{state.message}</p>
            {state.recovery !== "retry" && <p className="mt-3 text-sm">A new guest session starts with an empty cart and consultation history.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {state.recovery !== "guest-expired" && <button type="button" className={cartButton}
                onClick={() => void load(state.recovery === "cart-expired" ? "current" : "ensure")}>Refresh guest cart</button>}
              {state.recovery !== "retry" && <button type="button" className={cartButton} onClick={() => void load("restart")}>
                Start a new guest session
              </button>}
            </div>
          </div>
        )}
        {pending && <p role="status" className="text-sm">{guestCartPendingLabels[pending]}</p>}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-red-800")}>{feedback.text}</p>}
        <DesignCodePreview scope="guest" disabled={cartLocked || state.phase === "loading"} onSaved={(id) => void load("current", id)} />
        {canSignIn && items.length > 0 && <p className="text-sm text-ring-primary/75">
          <Link href="/profile" className="font-semibold underline underline-offset-4">Sign in</Link> to move your guest rings to your account.
        </p>}
        {expiresAt && items.length > 0 && <p className="text-sm text-ring-primary/70">Guest cart expires <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.</p>}
        {state.phase === "ready" && (items.length ? items.map((item, index) => {
          const selectedItem = selected.includes(item.draftId);
          const issue = review?.isValid === false ? review.issues.find(({ draftId }) => draftId === item.draftId) : undefined;
          const editor = sizeEditor?.draftId === item.draftId ? sizeEditor : null;
          const editorId = `size-editor-${item.draftId}`;
          const packageName = accountPackageName[item.configuration?.personalizationPackage ?? "NONE"];
          const gemstoneCount = item.configuration?.gemstoneSelections.length ?? 0;
          const canEdit = canEditPlainGuestDraft(item);
          return (
            <CartItemCard
              key={item.draftId}
              index={index}
              name={item.templateName}
              price={item.estimatedPrice}
              packageName={packageName}
              selected={selectedItem}
              disableToggle={cartLocked || (!selectedItem && selected.length >= 2)}
              onToggle={() => toggleSelection(item.draftId)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                <Detail label="Gemstone" value={gemstoneCount ? `${gemstoneCount} selected` : "None"} />
                <Detail label="Ring size" value={`Size ${item.targetSize}`} />
                <Detail label="Package" value={packageName} />
                {item.configuration?.memoryEnabled && <Detail label="Digital Memory" value="Included" />}
                {item.maintenancePlan && <Detail label="Care plan" value={retailCarePlanLabel} />}
              </>}
            >
              {issue && <p className="mt-3 text-sm text-red-800" role="status">{guestCartCheckIssueLabels[issue.code]}</p>}
              <div className="mt-4 flex min-w-0 flex-wrap items-center gap-3">
                {canEdit && <button type="button" className={cartButton} aria-expanded={Boolean(editor)} aria-controls={editor ? editorId : undefined}
                  disabled={pending !== null || (cartLocked && !editor)} onClick={() => editor ? closeSize() : void openSize(item.draftId)}>
                  {editor ? "Cancel size edit" : "Edit size"}
                </button>}
                {canEdit && <button type="button" className={cartButton} disabled={cartLocked}
                  onClick={() => void change({ kind: "duplicate", item })}>Duplicate</button>}
                <button type="button" className={cartDanger} disabled={cartLocked} onClick={() => void change({ kind: "remove", item })}>Remove</button>
              </div>
              {editor && (
                <div id={editorId} className="mt-4">
                  {editor.phase === "loading" && <p role="status" className="text-sm">Loading current size…</p>}
                  {editor.phase === "error" && (
                    <>
                      <p role="alert" className="text-sm text-red-800">{editor.message}</p>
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
                        <button type="submit" className={cartButton}>{issue?.code === "PRICE_CHANGED" ? "Refresh estimate" : "Save size"}</button>
                      </fieldset>
                    </form>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-x-2">
                <DesignCodeActions scope="guest" draftId={item.draftId} disabled={cartLocked || Boolean(editor)} />
                <DesignCodeActions scope="guest" draftId={item.draftId} disabled={cartLocked || Boolean(editor)} purpose="PREVIEW_LINK" />
              </div>
            </CartItemCard>
          );
        }) : <EmptyCart catalogHref="/collection/catalog" />)}
        {review?.isValid && review.checkoutQuote && <CartCheckoutQuotePreview quote={review.checkoutQuote} items={items} />}
        {state.phase === "ready" && review?.isValid && !review.checkoutTicket && <OrderDeliveryAddress scope="guest-cart" panelClass={deliveryCoveragePanel}
          buttonClass={cartButton} description={deliveryCoverageDescription} />}
      </>}
      summary={state.phase === "ready" && (
        <CartSummary ringCount={selected.length} total={review?.isValid ? review.totalEstimatedPrice : total}>
          <button type="button" className={review?.isValid && review.checkoutTicket && review.checkoutQuote ? summarySecondary : summaryButton} disabled={!selected.length || cartLocked}
            onClick={checkEstimates}>
            Check latest estimates <ArrowRight size={14} />
          </button>
          {review?.isValid && review.checkoutTicket && review.checkoutQuote &&
            <div className="mt-3">
              <CartPlaceOrder key={review.checkoutTicket} scope="guest" ticket={review.checkoutTicket}
                total={review.checkoutQuote.finalTotal} buttonClass={summaryButton} disabled={cartLocked} />
            </div>}
          <p className="mt-3 text-center text-sm text-white/80">
            {selectionNeedsAccount
              ? canSignIn
                ? <><Link href="/profile" className="font-semibold underline underline-offset-4">Sign in</Link> before ordering personalized rings.</>
                : "An account is required to order personalized rings."
              : review?.isValid ? "Current estimate for the selected rings" : "Select one or two rings to check their latest estimates."}
          </p>
          {review?.isValid && <p role="status" className="sr-only">
            Current estimate for the selected rings · {formatVND(review.totalEstimatedPrice)}
          </p>}
          {needRefresh && <button type="button" className={summaryLink} onClick={() => void load("current")}>
            Refresh guest cart
          </button>}
          {items.length > 0 && (
            <AlertDialog key={state.cart.id}>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={cartLocked}
                  className={summaryLink}>
                  Empty guest cart
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent appearance="customer">
                <AlertDialogHeader>
                  <AlertDialogTitle className={customerUi.sectionTitle}>Empty your guest cart?</AlertDialogTitle>
                  <AlertDialogDescription>All rings in this cart will be removed.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel variant="customer-secondary" size="customer">Keep rings</AlertDialogCancel>
                  <AlertDialogAction variant="customer-destructive" size="customer" disabled={cartLocked}
                    onClick={() => void change({ kind: "abandon", cartId: state.cart.id })}>
                    Empty cart
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CartSummary>
      )}
    />
  );
}

function CartLayout({ label, description, items, busy, summary, children }: {
  label: string;
  description?: string;
  items: ReactNode;
  busy?: boolean;
  summary: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main id="top" className={cn(customerUi.page, "flex flex-col")}>
      <Navbar />
      <header className="border-b border-customer-border/25 pt-24 pb-7 sm:pt-28 sm:pb-9">
        <div className={customerUi.container}>
          <p className="mb-2 text-sm font-medium text-customer-muted">{label}</p>
          <CustomerPageHeading description={description}>Your cart</CustomerPageHeading>
        </div>
      </header>
      <div className={cn(customerUi.container, "grid flex-1 content-start gap-7 py-7 sm:py-10", summary && "lg:grid-cols-[minmax(0,1fr)_21rem]")}>
        <section aria-label="Cart items" aria-busy={busy} className="min-w-0 space-y-4">{items}</section>
        {summary && <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">{summary}</aside>}
      </div>
      <AccountFooter />
      {children}
    </main>
  );
}

function EmptyCart({ catalogHref }: { catalogHref: string }) {
  return (
    <CustomerState title="Your cart is empty">
      <Link href={catalogHref} className={cartButton}>
        Browse collections <ArrowRight aria-hidden />
      </Link>
    </CustomerState>
  );
}

function CartSummary({ ringCount, allRings, total, totalLabel = "Estimated total", children }: {
  ringCount: number; allRings?: boolean; total: number | null; totalLabel?: string; children: ReactNode;
}) {
  return (
    <div className={customerUi.summary}>
      <h2 className="font-serif text-2xl leading-tight">Summary</h2>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 border-b border-white/20 pb-3 text-sm tabular-nums">
        <span className="text-txt-inverse/80">Ring items</span>
        <span>{ringCount} {allRings ? "saved" : "selected"}</span>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 py-4">
        <span className="text-sm text-txt-inverse/80">{totalLabel}</span>
        <span className="text-xl leading-snug font-semibold text-ring-accent-soft tabular-nums wrap-anywhere">{total === null ? "—" : formatVND(total)}</span>
      </div>
      {children}
    </div>
  );
}

function LocalCartItemCard({
  item,
  index,
  gemstoneUnavailable,
  selected,
  onToggle,
  onRemove,
}: {
  item: PrototypeSavedCartItem;
  index: number;
  gemstoneUnavailable: boolean;
  selected: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const product = getPrototypeProduct(item.productId);
  if (!product) return null;
  const materials = buildStudioMaterialOptions(product.availableMaterials);
  const gemstones = buildStudioGemstoneOptions(product.availableGemstones);
  const price = estimateCatalogDesignPrice(
    product.basePrice,
    item.design,
    materials,
    gemstones,
    product.baseMaterialId,
  );

  const packageName = packageLabel(item.design.package);
  return (
    <CartItemCard name={product.name} thumbnail={product.thumbnailUrl} price={price} packageName={packageName}
      index={index} selected={selected} onToggle={onToggle}
      details={<>
        <Detail label="Material" value={materialLabel(item.design, materials)} />
        <Detail label="Gemstone" value={gemstoneLabel(item.design, gemstones)} />
        <Detail label="Ring size" value={`Size ${item.design.size}`} />
        <Detail label="Added" value={new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(item.addedAt))} />
      </>}
    >
      {gemstoneUnavailable && <p className="mt-3 text-sm text-shop-muted">This stone is unavailable. Design a ring with another stone and replace this cart item.</p>}
      {(item.design.maintenancePlan || item.design.memoryEnabled) && (
        <div className="mt-3"><RingBenefitSummary benefits={item.design} /></div>
      )}
      <div className={cn(customerUi.actionArea, "mt-5")}>
        <Link
          href={`/design/${encodeURIComponent(item.productId)}`}
          className={cartButton}
        >
          <Pencil size={12} /> Edit design
        </Link>
        <button
          type="button"
          onClick={onRemove}
          className={cartDanger}
        >
          <Trash2 size={12} /> Remove
        </button>
      </div>
    </CartItemCard>
  );
}

function CartItemCard({ name, thumbnail, price, packageName, index, selected, onToggle, disableToggle, details, children }: {
  name: string;
  thumbnail?: string;
  price: number | null;
  packageName: string;
  index: number;
  selected?: boolean;
  onToggle?: () => void;
  disableToggle?: boolean;
  details: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
      className={cn(
        "group overflow-hidden rounded-xl border bg-customer-surface motion-safe:transition-colors motion-safe:duration-150",
        selected
          ? "border-customer-border"
          : "border-customer-border/35",
      )}
    >
      <div className="grid sm:grid-cols-[11.5rem_minmax(0,1fr)]">
        <div className={cn("relative overflow-hidden bg-[#e9e1d5] sm:min-h-full", thumbnail ? "min-h-48" : "min-h-28")}>
          {thumbnail ? (
            <Image src={thumbnail} alt={name} fill sizes="(max-width: 639px) calc(100vw - 40px), 184px"
              className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.035]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-ring-background to-ring-accent/25" aria-hidden="true">
              <ShoppingBag className="text-ring-primary/35" size={25} />
            </div>
          )}
          <span className="absolute top-4 left-4 rounded-full border border-white/25 bg-ring-secondary/90 px-3 py-1 font-sans text-[8px] tracking-[0.2em] text-white uppercase">
            Ring {index + 1}
          </span>
          {onToggle && <button
            type="button"
            onClick={onToggle}
            disabled={disableToggle}
            aria-label={selected ? "Deselect ring" : "Select ring"}
            aria-pressed={selected}
            className={cn(
              buttonVariants({ variant: "customer-icon", size: "customer-icon" }),
              "absolute top-3 right-3 rounded-full focus-visible:outline-offset-[-3px]",
              selected
                ? "border-customer-accent bg-customer-accent text-ring-secondary hover:bg-ring-accent-soft"
                : "border-white/35 bg-customer-ink text-white hover:bg-ring-secondary focus-visible:outline-txt-inverse",
            )}
          >
            {selected ? (
              <Check size={15} />
            ) : (
              <span className="size-2 rounded-full border border-current" />
            )}
          </button>}
        </div>
        <div className="flex min-w-0 flex-col p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
            <div className="min-w-0">
              <p className="text-sm text-customer-muted">{packageName}</p>
              <h2 className="mt-2 wrap-anywhere font-serif text-3xl">{name}</h2>
            </div>
            <p className="text-lg font-semibold tabular-nums wrap-anywhere">{price === null ? "Estimate unavailable" : formatVND(price)}</p>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-ring-primary/8 py-4 text-sm">
            {details}
          </dl>
          {children}
        </div>
      </div>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-customer-muted">{label}</dt>
      <dd className="mt-0.5 wrap-anywhere text-ring-primary">{value || "—"}</dd>
    </div>
  );
}
