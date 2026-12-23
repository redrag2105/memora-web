"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerState } from "@/components/ui/customer-feedback";
import { FolioBill } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { checkoutPreviewPricing } from "@/lib/catalog/checkout-preview-pricing";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { Skeleton } from "@/components/ui/skeleton";
import { cartCheckoutHref, studioReturnDestination } from "@/lib/catalog/studio-retail";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCardSkeleton } from "./cart-item-card";
import { useCheckoutMotion } from "./use-checkout-motion";
import { CheckoutRingThumbnail, checkoutBillItems, type CheckoutItem } from "./checkout-summary";

export const cartAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });
const summaryPanel = "min-w-0 border-t border-ring-accent/60 bg-ring-background-warm px-4 py-5 sm:px-6";

export function CartLayout({ count, notice, toolbar, items, busy, loading, summary, studioReturn }: {
  count?: number; notice?: ReactNode; toolbar?: ReactNode; items: ReactNode; busy?: boolean; loading?: boolean; summary?: ReactNode;
  studioReturn?: string | null;
}) {
  const motion = useCheckoutMotion("cart", !loading);
  const search = useSearchParams();
  const studio = studioReturnDestination(studioReturn ?? search.get("studio"));
  return (
    <main id="top" className={customerUi.page} data-route-loading={loading ? "Cart" : undefined}>
      <div className={cn(customerUi.container, "max-w-[1240px] pt-3 pb-10 sm:pt-4 sm:pb-14")}>
        <header ref={motion} className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2 border-b border-customer-border/35 pt-6 pb-4 sm:pt-9 sm:pb-5">
          <div className="min-w-0">
            <CustomerPageHeading className="text-4xl sm:text-5xl">Your cart</CustomerPageHeading>
            {count !== undefined && <p className="mt-2 text-sm text-customer-muted">{count} saved {count === 1 ? "ring" : "rings"}</p>}
            {loading && <Skeleton className="mt-2 h-5 w-24" />}
          </div>
          <Link href={studio ?? "/collection"} className={cartAction}>{studio ? "Continue designing" : "Continue shopping"} <ArrowRight aria-hidden size={16} /></Link>
        </header>
        <div className="mt-5 min-w-0 sm:mt-6">
          {notice && <div className="mb-4">{notice}</div>}
          <div className={cn("grid min-w-0 gap-6", summary &&
            "min-[960px]:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-x-10")}>
            <section aria-label="Cart items" aria-busy={busy} className="min-w-0">
              {toolbar}
              <div className="min-w-0 [&>[role=alert]]:mt-3 [&>[role=status]]:mt-3">{items}</div>
            </section>
            {summary && <aside aria-label="Cart summary and tools"
              className="grid min-w-0 self-start gap-3 [@media(min-width:960px)_and_(min-height:760px)]:sticky [@media(min-width:960px)_and_(min-height:760px)]:top-24">
              {summary}
            </aside>}
          </div>
        </div>
      </div>
    </main>
  );
}

export function CartSkeleton({ guest = false, studioReturn }: { guest?: boolean; studioReturn?: string | null } = {}) {
  return <>
    <span role="status" className="sr-only">Loading your cart…</span>
    <CartLayout busy loading studioReturn={studioReturn} notice={guest && (
      <div aria-hidden className="grid gap-2 border-b border-customer-border/30 bg-ring-background-warm px-4 py-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-60 max-w-full" />
      </div>
    )} toolbar={
      <div aria-hidden className="flex min-h-12 items-center justify-between border-b border-customer-border/35">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-24" />
      </div>
    } items={<><CartCardSkeleton /><CartCardSkeleton /></>} summary={<>
      <div className={cn(summaryPanel, "grid gap-3")}>
        <h2 className="font-serif text-[1.75rem] leading-tight">Order summary</h2>
        <Skeleton className="h-4 w-28" />
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-customer-border/25 pt-3">
          <span className="text-sm">Estimated total</span>
          <Skeleton className="h-6 w-20" />
        </div>
        <Button type="button" disabled variant="customer-primary" size="customer-lg" className="w-full">Continue to checkout <ArrowRight aria-hidden size={16} /></Button>
        <Skeleton className="mx-auto h-3 w-2/3" />
      </div>
      <div className="flex min-h-12 items-center gap-2 border-y border-customer-border/30 px-2 text-sm font-semibold">Have a Design Code?</div>
    </>} />
  </>;
}

export function EmptyCart() {
  return <div className="mx-auto max-w-lg px-4 py-10 text-center sm:py-14">
    <span className="mx-auto grid size-12 place-items-center rounded-full bg-customer-disabled text-customer-ink"><ShoppingBag size={21} aria-hidden /></span>
    <h2 className="mt-4 font-serif text-3xl">Your cart is empty.</h2>
    <p className="mt-2 text-sm text-customer-muted">Find a design that feels like you, and make it your own.</p>
    <Button asChild variant="customer-primary" size="customer" className="mt-5">
      <Link href="/collection">Explore collection <ArrowRight size={16} aria-hidden /></Link>
    </Button>
  </div>;
}

export function CartError({ message, children }: { message?: string; children: ReactNode }) {
  return <div className="mx-auto max-w-lg py-5 text-center [&_div]:justify-center">
    <CustomerState title="We couldn't load your cart." description={message ?? "Please try again to retrieve your saved rings."} error>
      {children}
    </CustomerState>
  </div>;
}

export function CartSummary({ selected, items, total, preview, disabled, checking, savedEstimate, blocker }: {
  selected: string[]; items: readonly CheckoutItem[]; total: number | null; preview: boolean; disabled: boolean; checking: boolean;
  savedEstimate: boolean; blocker?: string;
}) {
  const lunar = useLunarCampaign();
  const label = <>Continue to checkout <ArrowRight size={16} aria-hidden /></>;
  const helper = !selected.length ? "Select a ring to continue." : blocker ??
    (checking ? "Checking the latest prices. The bill shows your last known estimates."
      : disabled ? "Checkout will be available when your cart is ready." : savedEstimate
        ? "The bill shows your last known estimates. We’ll check the latest prices at checkout."
        : "We’ll check the latest price at checkout.");
  const href = selected.length > 0 && !blocker && !disabled && !checking && cartCheckoutHref(selected);
  const pricing = preview && total !== null && items.length === selected.length && items.every(({ personalizationPackage }) => personalizationPackage === "NONE")
    ? checkoutPreviewPricing(items.map(({ estimatedPrice }) => ({ amount: estimatedPrice, campaignEligible: true })), lunar, { state: "pending" })
    : undefined;
  const document: FolioDocument = pricing ? { kind: "checkout-preview", pricing, pickup: false } : {
    kind: "checkout-estimate", estimatedTotal: total, saved: checking || disabled || savedEstimate,
    lines: selected.length ? [{ id: "delivery", label: "Delivery fee", amount: null, unavailableLabel: "Pending selection" }] : [],
  };
  const byId = new Map(items.map((item) => [item.draftId, item]));
  const bill = { document, items: checkoutBillItems(items), thumbnail: ({ id }: { id: string }) => {
    const item = byId.get(id);
    return <CheckoutRingThumbnail design={item?.preview} materialName={item?.materialName} />;
  } };
  return <div className="grid gap-3">
    <FolioBill {...bill} compact title="Order summary" actions={selected.length > 0 && <FolioBillDialog {...bill}
      title="Price breakdown" trigger={<Button variant="customer-secondary" size="customer">View full bill</Button>} />} />
    {href && href !== "/cart" ?
      <Button asChild variant="customer-primary" size="customer-lg" className="w-full">
        <Link href={href}>{label}</Link>
      </Button> :
      <Button type="button" disabled variant="customer-primary" size="customer-lg" className="w-full">{label}</Button>}
    <p className="text-center text-sm text-customer-muted"
      role="status">{helper}</p>
  </div>;
}
