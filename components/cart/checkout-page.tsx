"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CartPlaceOrder } from "./cart-place-order";
import { CheckoutFrame, checkoutLink as link } from "./checkout-frame";
import { useAccountCart } from "./use-account-cart";
import { useGuestCart } from "./use-guest-cart";
import { readStudioCheckout } from "@/components/shop/designer/studio-cart-add";
import { sharedCheckoutPackage } from "@/lib/catalog/cart-order";
import { cartCheckoutHref } from "@/lib/catalog/studio-retail";
import { accountSignInHref } from "@/lib/account-destination";
import { rememberGuestCheckout } from "@/lib/catalog/guest-checkout-return";

const stockIssue = "A selected material or gemstone is out of stock. Return to your cart to update the selection.";

function checkoutIssue(review: { isValid: boolean; issues?: { code: string }[] }) {
  if (review.issues?.some(({ code }) => code === "OUT_OF_STOCK")) return stockIssue;
  return review.isValid ? "Checkout is unavailable for this selection." : "The selected rings or prices changed. Return to your cart to review them.";
}

export function CheckoutLoading() {
  return <CheckoutFrame loading>
    <p role="status" className="sr-only">Preparing checkout…</p>
    <div aria-hidden className="grid gap-4 border-t border-customer-border/35 pt-4 motion-safe:animate-pulse">
      <div className="h-6 w-35 rounded bg-customer-border/20" />
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="h-11 rounded-sm bg-customer-border/15" />
        <div className="h-11 rounded-sm bg-customer-border/15" />
      </div>
      <div className="grid gap-3 border-t border-customer-border/25 pt-4">
        <div className="h-5 w-30 rounded bg-customer-border/20" />
        <div className="h-11 rounded-lg bg-customer-border/15" />
      </div>
    </div>
  </CheckoutFrame>;
}

function selectionIssue(selected: string[], ringIds: string[], purchase: string | undefined) {
  if (purchase) {
    const handoff = readStudioCheckout();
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
    if (!ready || requested.current === identity) return;
    requested.current = identity;
    void check();
  }, [ready, identity, check]);
}

function CheckoutNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div role={error ? "alert" : "status"} className="grid gap-3 border-y border-customer-border/35 py-5 text-sm leading-relaxed wrap-anywhere">
    {children}
  </div>;
}

export function CheckoutPage({ ringIds, purchase, resumeGuest, origin }: {
  ringIds: string[]; purchase?: string; resumeGuest: boolean; origin?: "studio";
}) {
  const { state, selected, review, reviewing, reviewError, checkEstimates, refresh } = useAccountCart(true);
  const issue = state.phase === "ready" ? selectionIssue(selected, ringIds, purchase) : undefined;
  useAutoReview(state.phase === "ready" && !issue && selected.length > 0, selected.join(":"), checkEstimates);
  if (state.phase === "loading" || state.phase === "error") return state.phase === "loading" ? <CheckoutLoading />
    : <CheckoutFrame><CheckoutNotice error>{state.message}
      <button type="button" className={`${link} cursor-pointer`} onClick={() => void refresh()}>Retry checkout</button>
    </CheckoutNotice></CheckoutFrame>;
  if (state.phase === "signed-out") return <GuestCheckout ringIds={ringIds} purchase={purchase} origin={origin} />;
  const items = state.account.cart.items.filter(({ draftId }) => selected.includes(draftId));
  const quote = !reviewing && !reviewError && review?.isValid ? review.checkoutQuote : undefined;
  const ready = Boolean(review?.isValid && review.checkoutTicket && quote);
  return <CheckoutFrame items={issue ? [] : items} quote={quote} origin={origin} scope="account" stage={ready && !issue ? "details" : "notice"}>
    {issue ? <CheckoutNotice error>{issue}
      {resumeGuest && state.account.claimKey && <button type="button" className={`${link} cursor-pointer`}
        onClick={() => void refresh(undefined, true)}>Move your guest rings and continue</button>}
    </CheckoutNotice>
      : reviewError ? <CheckoutNotice error>{reviewError.message}
        {!reviewError.refreshCart && <button type="button" className={`${link} cursor-pointer`} onClick={() => void checkEstimates()}>Retry estimate</button>}
      </CheckoutNotice>
      : reviewing || !review ? <CheckoutNotice>Checking the current price of your rings…</CheckoutNotice>
      : review.isValid && review.checkoutTicket && quote ? <CartPlaceOrder key={review.checkoutTicket} scope="account"
        ticket={review.checkoutTicket} preP1Notice={review.preP1Notice}
        signInHref={accountSignInHref(cartCheckoutHref(selected, false, origin))}
        sharedPackage={sharedCheckoutPackage(items.map(({ personalizationPackage }) => personalizationPackage))} />
      : <CheckoutNotice error>{checkoutIssue(review)}</CheckoutNotice>}
  </CheckoutFrame>;
}

function GuestCheckout({ ringIds, purchase, origin }: { ringIds: string[]; purchase?: string; origin?: "studio" }) {
  const { state, selected, review, pending, feedback, checkEstimates } = useGuestCart();
  const issue = state.phase === "ready" ? selectionIssue(selected, ringIds, purchase) : undefined;
  const items = state.phase === "ready" ? state.cart.items.filter(({ draftId }) => selected.includes(draftId))
    .map((item) => ({ ...item, personalizationPackage: item.configuration?.personalizationPackage ?? ("NONE" as const),
      memoryEnabled: item.configuration?.memoryEnabled, gemstoneCount: item.configuration?.gemstoneSelections.length,
      hasMaintenance: Boolean(item.maintenancePlan) })) : [];
  const needsAccount = items.some(({ personalizationPackage }) => personalizationPackage !== "NONE");
  const originalCheckout = purchase ? `/checkout?${new URLSearchParams({ purchase })}`
    : ringIds.length ? cartCheckoutHref(ringIds, false, origin) : undefined;
  const reauthenticate = originalCheckout && <Link href={accountSignInHref(originalCheckout)} className={link}>Sign in to recover your checkout</Link>;
  useAutoReview(state.phase === "ready" && !issue && !needsAccount && selected.length > 0, selected.join(":"), checkEstimates);
  if (state.phase === "loading" || state.phase === "error") return state.phase === "loading" ? <CheckoutLoading />
    : <CheckoutFrame><CheckoutNotice error>{state.message}{reauthenticate}</CheckoutNotice></CheckoutFrame>;
  const quote = !pending && !feedback?.error && review?.isValid ? review.checkoutQuote : undefined;
  const ready = Boolean(review?.isValid && review.checkoutTicket && quote);
  return <CheckoutFrame items={issue ? [] : items} quote={quote} origin={origin} scope="guest"
    stage={issue ? "notice" : needsAccount ? "account" : ready ? "details" : "notice"}>
    {issue ? <CheckoutNotice error>{issue}{reauthenticate}</CheckoutNotice>
      : needsAccount ? <CustomerAccess title="Sign in to continue" actionLabel="Sign in to Memora"
        description="Personalized rings require a Memora account. Your selected rings will be here when you return."
        href={accountSignInHref(cartCheckoutHref(selected, true, origin))} onNavigate={() => rememberGuestCheckout(selected)} />
      : feedback?.error ? <CheckoutNotice error>{feedback.text}
        <button type="button" className={`${link} cursor-pointer`} onClick={() => void checkEstimates()}>Retry estimate</button>
      </CheckoutNotice>
      : pending || !review ? <CheckoutNotice>Checking the current price of your rings…</CheckoutNotice>
      : review.isValid && review.checkoutTicket && quote ? <CartPlaceOrder key={review.checkoutTicket} scope="guest" ticket={review.checkoutTicket} />
      : <CheckoutNotice error>{checkoutIssue(review)}</CheckoutNotice>}
  </CheckoutFrame>;
}
