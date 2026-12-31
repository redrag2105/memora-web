"use client";

import { useId, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useConciergeEntry } from "@/components/account/concierge-entry";
import bag from "./shopping-bag.module.css";
import { ArrowRight, ChevronDown } from "lucide-react";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { PriceAmount } from "@/components/ui/price-amount";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { checkoutPreviewPricing } from "@/lib/catalog/checkout-preview-pricing";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { Skeleton } from "@/components/ui/skeleton";
import { cartCheckoutHref, studioReturnDestination } from "@/lib/catalog/studio-retail";
import { CartCardSkeleton } from "./cart-item-card";
import { useCheckoutMotion } from "./use-checkout-motion";
import { CheckoutRingThumbnail, checkoutBillItems } from "./checkout-summary";
import type { CartBillItem } from "./cart-bill-items";

export const cartAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });

export function CartLayout({ count, notice, toolbar, items, busy, loading, summary, studioReturn, headingRef }: {
  count?: number; notice?: ReactNode; toolbar?: ReactNode; items: ReactNode; busy?: boolean; loading?: boolean; summary?: ReactNode;
  studioReturn?: string | null;
  headingRef?: Ref<HTMLHeadingElement>;

}) {
  const concierge = useConciergeEntry();

  const motion = useCheckoutMotion("cart", !loading);
  const search = useSearchParams();
  const studio = studioReturnDestination(studioReturn ?? search.get("studio"));
  const hasSelection = Boolean(loading || toolbar);
  return <main id="top" className={bag.spread} data-route-loading={loading ? "Cart" : undefined}>
    <header className={bag.cover} ref={motion}>
      <h1 ref={headingRef} tabIndex={-1}>Shopping <em>bag</em></h1>
    </header>
    <section className={bag.paper} aria-label="Cart items" aria-busy={busy}>
      {hasSelection && <h2>Your <em>selection</em> {count !== undefined && <sup>{count}</sup>}</h2>}
      {notice && <div className={bag.notice}>{notice}</div>}
      {toolbar}
      <div className={hasSelection ? bag.list : bag.rest}>{items}</div>
      {summary}
      {!loading && hasSelection && <nav aria-label="Shopping links" className={bag.links}>
        <Link href={studio ?? "/collection"}>{studio ? "Continue designing" : "Continue shopping"} <ArrowRight size={16} aria-hidden /></Link>
        {concierge && <button type="button" aria-haspopup="dialog" onClick={event => concierge.show(event.currentTarget, "ai")}>Ask Memora AI</button>}
      </nav>}
    </section>
  </main>;
}

export function CartSkeleton({ guest = false, studioReturn }: { guest?: boolean; studioReturn?: string | null } = {}) {
  return <>
    <span role="status" className="sr-only">Loading your cart…</span>
    <CartLayout busy loading studioReturn={studioReturn} notice={guest && <Skeleton className="h-9" />}
      toolbar={<Skeleton className="my-3 h-10" />}
      items={<><CartCardSkeleton /><CartCardSkeleton /><CartCardSkeleton /></>}
      summary={<Skeleton className="mt-4 h-14" />} />
  </>;
}

function BagState({ error, message, children }: { error?: boolean; message: string; children: ReactNode }) {
  return <div className={bag.state}>
    <div className={bag.illustration} aria-hidden="true">
      <svg viewBox="0 0 800 290" fill="none">
        <defs>
          <linearGradient id="bag-thread">
            <stop stopColor="#bb8840" stopOpacity="0" />
            <stop offset=".35" stopColor="#bb8840" />
            <stop offset=".7" stopColor="#d3a364" />
            <stop offset="1" stopColor="#d3a364" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="url(#bag-thread)">
          {Array.from({ length: 8 }, (_, i) => <path key={i}
            d={`M0 ${153 + 6 * i} C190 ${-80 + 22 * i} 225 ${278 - 12 * i} 424 178 S690 ${10 + 22 * i} 800 ${165 - 5 * i}`} />)}
        </g>
      </svg>
      <span />
    </div>
    <h2>{error ? <>Bag <em>unavailable</em></> : <>Your bag is <em>empty</em></>}</h2>
    <p role={error ? "alert" : "status"}>{message}</p>
    <div className={bag.recovery}>{children}</div>
  </div>;
}

export function EmptyCart() {
  return <BagState message="Explore the collection and choose a ring to make your own.">
    <Link href="/collection">Explore collection <ArrowRight aria-hidden /></Link>
  </BagState>;
}

export function CartError({ message, children }: { message?: string; children: ReactNode }) {
  return <BagState error message={message ?? "We couldn’t load your saved rings. Please try again."}>
    {children}
  </BagState>;
}

export function CartSummary({ selected, items, total, preview, disabled, checking, savedEstimate, blocker, retryPrices }: {
  selected: string[]; items: readonly CartBillItem[]; total: number | null; preview: boolean; disabled: boolean; checking: boolean;
  savedEstimate: boolean; blocker?: string; retryPrices: () => void;
}) {
  const lunar = useLunarCampaign();
  const hintId = useId();
  const helper = !selected.length ? "Select a ring to continue."
    : (checking ? "Checking the latest prices."
      : savedEstimate ? "The latest estimate couldn’t be verified. Check prices again or deselect the affected ring."
        : blocker ?? (disabled ? "Checkout will be available when your cart is ready."
        : "Delivery and final prices are confirmed at checkout."));
  const destination = selected.length > 0 && !blocker && !disabled && !checking && !savedEstimate ? cartCheckoutHref(selected) : undefined;
  const action = { count: selected.length, href: destination === "/cart" ? undefined : destination, hintId,
    rememberSelection() {
      const current = new URL(window.location.href);
      current.searchParams.delete("ring");
      for (const id of selected) current.searchParams.append("ring", id);
      window.history.replaceState(window.history.state, "", current);
    },
  };
  const currentTotal = blocker || checking || savedEstimate ? null : total;
  const pricing = preview && currentTotal !== null && items.length === selected.length
    ? checkoutPreviewPricing(items.flatMap(({ estimatedPrice }) => estimatedPrice === null ? []
      : [{ amount: estimatedPrice, campaignEligible: true }]), lunar, { state: "pending" })
    : undefined;
  const document: FolioDocument = { kind: "cart-estimate", merchandise: pricing?.netMerchandiseTotal ?? currentTotal, preview: pricing };
  const byId = new Map(items.map((item) => [item.draftId, item]));
  const bill = { document, items: checkoutBillItems(items), thumbnail: ({ id }: { id: string }) => {
    const item = byId.get(id);
    return <CheckoutRingThumbnail design={item?.preview} materialName={item?.materialName} />;
  } };
  return <div className={bag.total} data-cart-dock="">
    <div>
      {items.length > 0 ? <FolioBillDialog {...bill} title="Price breakdown"
        trigger={<button type="button" aria-label="View full bill">Estimated total <ChevronDown size={16} aria-hidden /></button>} />
        : <span>Estimated total</span>}
      <strong aria-live="polite"><PriceAmount amount={document.merchandise} fallback="—" variant="display" compactCurrency /></strong>
    </div>
    <CartCheckoutAction {...action} />
    {pricing && <small>Development pricing preview</small>}
    <p id={hintId} className={action.href || !selected.length ? "sr-only" : undefined} role="status">{helper}</p>
    {savedEstimate && !checking && <Button type="button" variant="customer-tertiary" size="customer" onClick={retryPrices}>Check prices again</Button>}
  </div>;
}

function CartCheckoutAction({ count, href, hintId, rememberSelection }: { count: number; href?: string; hintId: string; rememberSelection: () => void }) {
  const label = count > 0 ? `Checkout (${count})` : "Checkout";
  return href
    ? <Button asChild variant="customer-purchase" size="customer-lg" className={bag.checkout}>
      <Link href={href} aria-describedby={hintId} onNavigate={rememberSelection}>{label}<ArrowRight aria-hidden /></Link>
    </Button>
    : <Button type="button" disabled aria-describedby={hintId} variant="customer-purchase" size="customer-lg" className={bag.checkout}>{label}<ArrowRight aria-hidden /></Button>;
}
