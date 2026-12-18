"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CartPlaceOrder } from "./cart-place-order";
import { CheckoutFrame, checkoutLink as link } from "./checkout-frame";
import { CheckoutLoading } from "./checkout-loading";
import { useAccountCart } from "./use-account-cart";
import { useGuestCart } from "./use-guest-cart";
import { readStudioCheckout } from "@/components/shop/designer/studio-cart-add";
import { sharedCheckoutPackage, type CheckoutPriceReview } from "@/lib/catalog/cart-order";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import type { PickupStore } from "@/lib/catalog/checkout-phone";
import type { CheckoutItem } from "./checkout-summary";
import { cartCheckoutHref, studioCartHref } from "@/lib/catalog/studio-retail";
import { accountSignInHref } from "@/lib/account-destination";
import { guestOrderSyncHref } from "@/lib/guest-order-sync";
import { GuestOrderSyncLink } from "@/components/account/guest-order-sync";
import { rememberGuestCheckout } from "@/lib/catalog/guest-checkout-return";
import { Button } from "@/components/ui/button";
import styles from "./checkout.module.css";

const stockIssue = "A selected material or gemstone is out of stock. Return to your cart to update the selection.";

function checkoutIssue(review: { isValid: boolean; issues?: { code: string }[] }) {
  if (review.issues?.some(({ code }) => code === "OUT_OF_STOCK")) return stockIssue;
  return review.isValid ? "Checkout is unavailable for this selection." : "The selected rings or prices changed. Return to your cart to review them.";
}

function selectionIssue(selected: string[], ringIds: string[], purchase: string | undefined, handoff: ReturnType<typeof readStudioCheckout>) {
  if (purchase) {
    if (handoff?.error) return handoff.error;
    if (!handoff || handoff.expectedCount !== selected.length || !handoff.draftIds.every((id) => selected.includes(id))) {
      return "This Studio selection could not be restored. Open your cart to select the rings again.";
    }
  } else if (!ringIds.length || ringIds.length !== selected.length || !ringIds.every((id) => selected.includes(id))) {
    return "Choose one or two available rings in your cart to continue.";
  }
}

function useAutoReview(ready: boolean, identity: string, check: () => Promise<void>) {
  const requested = useRef("");
  useEffect(() => {
    if (!ready) { requested.current = ""; return; }
    if (requested.current === identity) return;
    requested.current = identity;
    void check();
  }, [ready, identity, check]);
}

function CheckoutNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div role={error ? "alert" : "status"} className={cn("mb-4 flex min-w-0 items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm leading-relaxed wrap-anywhere",
    error ? "border-customer-error/25 bg-customer-error/5 text-customer-error" : "border-customer-border/35 bg-customer-elevated text-customer-muted")}>
    {error ? <CircleAlert size={16} aria-hidden className="mt-0.5 shrink-0" /> : <LoaderCircle size={16} aria-hidden className="mt-0.5 shrink-0 motion-safe:animate-spin" />}
    <div className="grid min-w-0 gap-2">{children}</div>
  </div>;
}

function StudioCheckoutRecovery({ items, studioHref }: { items: CheckoutItem[]; studioHref?: string }) {
  const count = items.length;
  return <>
    {count > 0 && <p>{count === 1 ? "One ring is already saved in your cart." : "Your rings are already saved in your cart."}</p>}
    {count > 0 && <ul className="grid gap-1.5 border-l border-customer-border pl-3 text-customer-muted">
      {items.map(({ draftId, templateName, materialName, targetSize }) => <li key={draftId}>{templateName} · {materialName} · Size {targetSize}</li>)}
    </ul>}
    <div className="flex flex-wrap gap-2">
      {studioHref && <Link href={studioHref} className={link}>Return to Studio</Link>}
      <Link href={studioCartHref(items.map(({ draftId }) => draftId), studioHref)} className={link}>
        {count === 1 ? "Review saved ring in cart" : count > 1 ? "Review saved rings in cart" : "Check your cart"}
      </Link>
    </div>
  </>;
}

function ReviewedCheckout({ items, quote, origin, reviewNotice, onReviewAgain, phonePreview, ...order }: Omit<ComponentProps<typeof CartPlaceOrder>, "priceReview" | "onPriceReview" | "updatedTotal" | "onOrderLock" | "onPreviewDeposit"> & {
  items: CheckoutItem[]; quote?: CartCheckoutQuote; origin?: "studio"; reviewNotice?: ReactNode; phonePreview: boolean;
}) {
  const [placement, setPlacement] = useState<{ ticket: string; review: CheckoutPriceReview }>();
  const [orderLocked, setOrderLocked] = useState(false);
  const [previewTicket, setPreviewTicket] = useState<string>();
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  const [lastQuote, setLastQuote] = useState<{ ticket: string; total: number; changed: boolean }>();
  const { ticket } = order;
  const previewDeposit = Boolean(phonePreview && ticket && previewTicket === ticket);
  useEffect(() => {
    if (!previewDeposit) {
      if (returnFocus.current) {
        returnFocus.current = false;
        details.current?.querySelector<HTMLElement>("[name='recipientName']")?.focus();
      }
      return;
    }
    previewHeading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [previewDeposit]);
  const priceReview = ticket && placement?.ticket === ticket ? placement.review : undefined;
  if (ticket && quote && lastQuote?.ticket !== ticket) {
    const previousTotal = placement && placement.ticket === lastQuote?.ticket && "checkoutQuote" in placement.review
      ? placement.review.checkoutQuote.finalTotal : lastQuote?.total;
    setLastQuote({ ticket, total: quote.finalTotal, changed: previousTotal !== undefined && previousTotal !== quote.finalTotal });
  }
  const currentQuote = priceReview ? ("checkoutQuote" in priceReview ? priceReview.checkoutQuote : undefined) : quote;
  const currentItems = currentQuote ? items.map((item) => {
    const ring = currentQuote.rings.find(({ draftId }) => draftId === item.draftId);
    return ring ? { ...item, estimatedPrice: ring.lines.reduce((total, line) => total + line.amount, 0) } : item;
  }) : items;
  return <CheckoutFrame items={currentItems} quote={currentQuote} origin={origin} scope={order.scope} orderLocked={orderLocked}
    stage={previewDeposit ? "deposit" : "details"}>
    {reviewNotice}
    {previewDeposit && <section aria-labelledby="deposit-preview-title" className="grid gap-3">
      <h2 id="deposit-preview-title" ref={previewHeading} tabIndex={-1} className={styles.sectionTitle}>Deposit preview</h2>
      <p className="text-sm leading-relaxed text-customer-muted">Phone verification is complete for this development preview. No order or payment was created.</p>
      <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={() => {
        returnFocus.current = true;
        setPreviewTicket(undefined);
      }}>Back to details</Button>
    </section>}
    <div ref={details} hidden={previewDeposit}>
      <CartPlaceOrder {...order} priceReview={priceReview} onOrderLock={setOrderLocked}
      updatedTotal={ticket && lastQuote?.ticket === ticket && lastQuote.changed ? lastQuote.total : undefined}
      onPriceReview={(review) => { if (ticket) setPlacement({ ticket, review }); }}
      onReviewAgain={onReviewAgain} onPreviewDeposit={phonePreview ? () => setPreviewTicket(ticket) : undefined} />
    </div>
  </CheckoutFrame>;
}

type CheckoutOptions = { phonePreview: boolean; pickupStore: PickupStore };

export function CheckoutPage({ ringIds, purchase, resumeGuest, origin, phonePreview, pickupStore }: CheckoutOptions & {
  ringIds: string[]; purchase?: string; resumeGuest: boolean; origin?: "studio";
}) {
  const { state, selected, review, reviewing, reviewError, checkEstimates, refresh } = useAccountCart(true);
  const handoff = purchase && state.phase === "ready" ? readStudioCheckout() : undefined;
  const issue = state.phase === "ready" ? selectionIssue(selected, ringIds, purchase, handoff) : undefined;
  const cartId = state.phase === "ready" ? state.account.cart.id : undefined;
  const identity = `${cartId}:${selected.join(":")}`;
  const originalCheckout = purchase ? `/checkout?${new URLSearchParams({ purchase })}` : cartCheckoutHref(ringIds, resumeGuest, origin);
  useAutoReview(state.phase === "ready" && !issue && selected.length > 0, identity, checkEstimates);
  if (state.phase === "loading" || state.phase === "error") return state.phase === "loading" ? <CheckoutLoading />
    : <CheckoutFrame requestedDraftId={ringIds.length === 1 ? ringIds[0] : undefined}><CheckoutNotice error>{state.message}
      {state.needsGuestSync ? <Link className={link} href={guestOrderSyncHref("/cart")}>Sync guest orders</Link>
        : state.access ? <Link className={link} href={accountSignInHref(originalCheckout)}>Sign in again</Link>
        : <button type="button" className={link + " cursor-pointer"} onClick={() => void refresh()}>Retry checkout</button>}
    </CheckoutNotice></CheckoutFrame>;
  if (state.phase === "signed-out") return <GuestCheckout ringIds={ringIds} purchase={purchase} origin={origin}
    phonePreview={phonePreview} pickupStore={pickupStore} />;
  const visibleIds = issue && handoff ? handoff.draftIds : selected;
  const items = state.account.cart.items.filter(({ draftId }) => visibleIds.includes(draftId));
  const quote = !reviewing && !reviewError && review?.isValid ? review.checkoutQuote : undefined;
  if (!issue) return <ReviewedCheckout key={identity} items={items} quote={quote} origin={origin} scope="account" draftKey={`account:${identity}`}
    phonePreview={phonePreview} pickupStore={pickupStore}
    ticket={quote && review?.isValid ? review.checkoutTicket : undefined} preP1Notice={review?.isValid ? review.preP1Notice : undefined}
    signInHref={accountSignInHref(cartCheckoutHref(selected, false, origin))}
    reviewNotice={reviewError ? <CheckoutNotice error>{reviewError.message}
      {reviewError.needsGuestSync && <Link className={link} href={guestOrderSyncHref("/cart")}>Sync guest orders</Link>}
      {!reviewError.refreshCart && <button type="button" className={`${link} cursor-pointer`} onClick={() => void checkEstimates()}>Retry estimate</button>}
    </CheckoutNotice> : reviewing || !review ? <CheckoutNotice>Checking the current price of your rings…</CheckoutNotice>
      : !quote || !review.isValid || !review.checkoutTicket ? <CheckoutNotice error>{checkoutIssue(review)}</CheckoutNotice> : undefined}
    onReviewAgain={() => void checkEstimates()}
    sharedPackage={sharedCheckoutPackage(items.map(({ personalizationPackage }) => personalizationPackage))} />;
  return <CheckoutFrame origin={origin} scope="account" studioReturnHref={handoff?.studioHref}>
    <CheckoutNotice error>{issue}
      {handoff && <StudioCheckoutRecovery items={items} studioHref={handoff.studioHref} />}
      <GuestOrderSyncLink returnTo="/cart" />
      {resumeGuest && state.account.claimKey && <button type="button" className={`${link} cursor-pointer`}
        onClick={() => void refresh(undefined, true)}>Move your guest rings and continue</button>}
    </CheckoutNotice>
  </CheckoutFrame>;
}

function GuestCheckout({ ringIds, purchase, origin, phonePreview, pickupStore }: CheckoutOptions & { ringIds: string[]; purchase?: string; origin?: "studio" }) {
  const { state, selected, review, pending, feedback, checkEstimates, load } = useGuestCart();
  const handoff = purchase && state.phase === "ready" ? readStudioCheckout() : undefined;
  const issue = state.phase === "ready" ? selectionIssue(selected, ringIds, purchase, handoff) : undefined;
  const visibleIds = issue && handoff ? handoff.draftIds : selected;
  const items = state.phase === "ready" ? state.cart.items.filter(({ draftId }) => visibleIds.includes(draftId))
    .map((item) => ({ ...item, personalizationPackage: item.configuration?.personalizationPackage ?? ("NONE" as const),
      memoryEnabled: item.configuration?.memoryEnabled, gemstoneCount: item.configuration?.gemstoneSelections.length,
      hasMaintenance: Boolean(item.maintenancePlan) })) : [];
  const personalized = items.some(({ personalizationPackage }) => personalizationPackage !== "NONE");
  const cartId = state.phase === "ready" ? state.cart.id : undefined;
  const identity = `${cartId}:${selected.join(":")}`;
  useAutoReview(state.phase === "ready" && !issue && selected.length > 0, identity, checkEstimates);
  if (state.phase === "loading" || state.phase === "error") return state.phase === "loading" ? <CheckoutLoading />
    : <CheckoutFrame scope="guest" requestedDraftId={ringIds.length === 1 ? ringIds[0] : undefined}>
      <CheckoutNotice error>{state.message}
        {state.recovery === "retry" && <button type="button" className={`${link} cursor-pointer`} onClick={() => void load("ensure")}>Retry guest checkout</button>}
      </CheckoutNotice>
    </CheckoutFrame>;
  const quote = !pending && !feedback?.error && review?.isValid ? review.checkoutQuote : undefined;
  const blocked = review?.isValid && review.checkoutBlock === "guest-personalization";
  const ticket = !personalized && !blocked && quote && review?.isValid ? review.checkoutTicket : undefined;
  const reviewNotice = feedback?.error ? <CheckoutNotice error>{feedback.text}
    <button type="button" className={`${link} cursor-pointer`} onClick={() => void checkEstimates()}>Retry estimate</button>
  </CheckoutNotice> : pending || !review ? <CheckoutNotice>Checking the current price of your rings…</CheckoutNotice>
    : blocked || (personalized && review.isValid) ? <CheckoutNotice error>
      <p>Guest ordering for this personalization is currently unavailable. Your ring configuration is saved.</p>
      <Link className={link} href={accountSignInHref(cartCheckoutHref(selected, true, origin))}
        onClick={() => rememberGuestCheckout(selected)}>Continue with an account</Link>
    </CheckoutNotice> : !ticket ? <CheckoutNotice error>{checkoutIssue(review)}</CheckoutNotice> : undefined;
  if (!issue && !personalized && !blocked) return <ReviewedCheckout key={identity} items={items} quote={quote} origin={origin} scope="guest" draftKey={`guest:${identity}`}
    ticket={ticket} reviewNotice={reviewNotice} onReviewAgain={() => void checkEstimates()} phonePreview={phonePreview} pickupStore={pickupStore} />;
  return <CheckoutFrame items={issue ? [] : items} quote={quote} origin={origin} scope="guest" placementUnavailable
    requestedDraftId={ringIds.length === 1 ? ringIds[0] : undefined}
    studioReturnHref={issue ? handoff?.studioHref : undefined}>
    {issue ? <CheckoutNotice error>{issue}{handoff && <StudioCheckoutRecovery items={items} studioHref={handoff.studioHref} />}</CheckoutNotice>
      : reviewNotice}
  </CheckoutFrame>;
}
