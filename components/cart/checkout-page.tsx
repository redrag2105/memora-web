"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerLoading } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { CartPlaceOrder } from "./cart-place-order";
import { CartCheckoutQuotePreview } from "./cart-checkout-quote";
import { useAccountCart } from "./use-account-cart";
import { useGuestCart } from "./use-guest-cart";
import { readStudioCheckout } from "@/components/shop/designer/studio-cart-add";
import { sharedCheckoutPackage } from "@/lib/catalog/cart-order";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { cartCheckoutHref, studioCartHref } from "@/lib/catalog/studio-retail";
import { accountSignInHref } from "@/lib/account-destination";
import { rememberGuestCheckout } from "@/lib/catalog/guest-checkout-return";
import { formatVND } from "@/lib/formatters";

type CheckoutItem = {
  draftId: string; templateName: string; materialName: string; targetSize: number; estimatedPrice: number;
  personalizationPackage: PublicRingPackage; memoryEnabled?: boolean; gemstoneCount?: number; hasMaintenance?: boolean;
};
const link = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });
const stockIssue = "A selected material or gemstone is out of stock. Return to your cart to update the selection.";

function checkoutIssue(review: { isValid: boolean; issues?: { code: string }[] }) {
  if (review.issues?.some(({ code }) => code === "OUT_OF_STOCK")) return stockIssue;
  return review.isValid ? "Checkout is unavailable for this selection." : "The selected rings or prices changed. Return to your cart to review them.";
}

function CheckoutFrame({ items = [], quote, children, origin, scope, loading }: {
  items?: CheckoutItem[]; quote?: CartCheckoutQuote; children: ReactNode; origin?: "studio"; scope?: "guest" | "account"; loading?: boolean;
}) {
  const total = quote?.finalTotal ?? items.reduce((sum, item) => sum + item.estimatedPrice, 0);
  const singleStudioRing = origin === "studio" && scope && items.length === 1;
  return <main className="min-h-svh bg-customer-page px-5 pb-12 text-customer-ink sm:px-8" data-route-loading={loading ? "Checkout" : undefined}>
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 border-b border-customer-border/35 py-3">
      <Link href={singleStudioRing ? `/design/edit/${items[0].draftId}?scope=${scope}` : studioCartHref(items.map(({ draftId }) => draftId))} className={link}>
        <ArrowLeft aria-hidden /> {singleStudioRing ? "Back to design" : "Back to cart"}
      </Link>
      <Link href="/" aria-label="Memora home" className="inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2">
        <MemoraLogo size="sm" />
      </Link>
    </header>
    <div className="mx-auto max-w-6xl pt-8 sm:pt-12">
      <CustomerPageHeading>Checkout</CustomerPageHeading>
      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-8">
        {items.length > 0 && <aside aria-label="Order summary" className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1">
          <div className="rounded-3xl bg-ring-primary p-5 text-white sm:p-7">
            <h2 className="font-serif text-3xl">Your selection</h2>
            <ul className="mt-3 divide-y divide-white/15">
              {items.map((item) => <li key={item.draftId} className="py-3">
                <h3 className="wrap-anywhere font-serif text-xl leading-tight">{item.templateName}</h3>
                <p className="mt-1 text-sm leading-relaxed text-white/80">
                  {item.materialName} · Size {item.targetSize} · {publicRingPackageNames[item.personalizationPackage]}
                </p>
                {(item.memoryEnabled || item.hasMaintenance || Boolean(item.gemstoneCount)) && <p className="mt-1 text-sm text-white/80">
                  {[
                    item.gemstoneCount ? `${item.gemstoneCount} gemstone${item.gemstoneCount === 1 ? "" : "s"}` : null,
                    item.memoryEnabled ? item.personalizationPackage === "SOUNDWAVE" ? "Digital Memory with WebAR" : "Digital Memory" : null,
                    item.hasMaintenance ? "3-year polishing" : null,
                  ].filter(Boolean).join(" · ")}
                </p>}
                <p className="mt-1 text-sm tabular-nums">{formatVND(item.estimatedPrice)}</p>
              </li>)}
            </ul>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-white/15 pt-4">
              <span className="text-sm">{quote?.autoFinalQuoteEligible ? "Order total" : "Estimated total"}</span>
              <strong className="font-serif text-[clamp(1.5rem,3vw,2.15rem)] font-medium text-ring-accent-soft tabular-nums">{formatVND(total)}</strong>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-white/80">
              {items.every(({ personalizationPackage }) => personalizationPackage === "NONE")
                ? "The 30% PayOS deposit is due within 24 hours of confirming your final quote."
                : "The first deposit is 30%. You can pay with PayOS from your order after checkout."}
            </p>
          </div>
          {quote && <CartCheckoutQuotePreview quote={quote} items={items} expanded />}
        </aside>}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
      </div>
    </div>
  </main>;
}

export function CheckoutLoading() {
  return <CheckoutFrame loading><CustomerLoading>Preparing checkout…</CustomerLoading></CheckoutFrame>;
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
  return <div role={error ? "alert" : "status"} className="grid gap-3 rounded-3xl border border-ring-primary/10 bg-white/65 p-6 text-sm leading-relaxed">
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
  const quote = review?.isValid ? review.checkoutQuote : undefined;
  return <CheckoutFrame items={items} quote={quote} origin={origin} scope="account">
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
  const quote = review?.isValid ? review.checkoutQuote : undefined;
  return <CheckoutFrame items={items} quote={quote} origin={origin} scope="guest">
    {issue ? <CheckoutNotice error>{issue}{reauthenticate}</CheckoutNotice>
      : needsAccount ? <CustomerAccess title="Continue with your Memora account"
        description="Sign in to order your personalized rings. We’ll keep this selection and bring you back to checkout."
        href={accountSignInHref(cartCheckoutHref(selected, true, origin))} onNavigate={() => rememberGuestCheckout(selected)} />
      : feedback?.error ? <CheckoutNotice error>{feedback.text}
        <button type="button" className={`${link} cursor-pointer`} onClick={() => void checkEstimates()}>Retry estimate</button>
      </CheckoutNotice>
      : pending || !review ? <CheckoutNotice>Checking the current price of your rings…</CheckoutNotice>
      : review.isValid && review.checkoutTicket && quote ? <CartPlaceOrder key={review.checkoutTicket} scope="guest" ticket={review.checkoutTicket} />
      : <CheckoutNotice error>{checkoutIssue(review)}</CheckoutNotice>}
  </CheckoutFrame>;
}
