"use client";

import { useId, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ShoppingBag } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerState } from "@/components/ui/customer-feedback";
import { FolioBill, FolioPaper } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { PriceAmount } from "@/components/ui/price-amount";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { checkoutPreviewPricing } from "@/lib/catalog/checkout-preview-pricing";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { Skeleton } from "@/components/ui/skeleton";
import { cartCheckoutHref, studioReturnDestination } from "@/lib/catalog/studio-retail";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCardSkeleton } from "./cart-item-card";
import { useCheckoutMotion } from "./use-checkout-motion";
import { CheckoutRingThumbnail, checkoutBillItems } from "./checkout-summary";
import type { CartBillItem } from "./cart-bill-items";
import styles from "./cart.module.css";

export const cartAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });

export function CartLayout({ count, notice, toolbar, items, busy, loading, summary, studioReturn, headingRef }: {
  count?: number; notice?: ReactNode; toolbar?: ReactNode; items: ReactNode; busy?: boolean; loading?: boolean; summary?: ReactNode;
  studioReturn?: string | null;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const motion = useCheckoutMotion("cart", !loading);
  const search = useSearchParams();
  const studio = studioReturnDestination(studioReturn ?? search.get("studio"));
  return (
    <main id="top" className={cn(customerUi.page, styles.page)} data-route-loading={loading ? "Cart" : undefined}>
      <div className={styles.container}>
        <header ref={motion} className={styles.header}>
          <div className="min-w-0">
            <p className="mb-2 text-xs text-customer-muted"><Link href="/collection" className="hover:underline">Collection</Link> / Shopping bag</p>
            <CustomerPageHeading className={styles.title} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>Your shopping bag</CustomerPageHeading>
            {count !== undefined && <p className="mt-2 text-sm text-customer-muted">{count} {count === 1 ? "ring" : "rings"} in your bag</p>}
            {loading && <Skeleton className="mt-2 h-5 w-24" />}
          </div>
          <Link href={studio ?? "/collection"} className={cartAction}>{studio ? "Continue designing" : "Continue shopping"}</Link>
        </header>
        <div className={styles.workspace}>
          <div className={styles.layout} data-summary={summary ? "" : undefined}>
            <section aria-label="Cart items" aria-busy={busy} className="min-w-0">
              {notice && <div className={styles.notice}>{notice}</div>}
              {toolbar}
              <div className="min-w-0 [&>[role=alert]]:mt-3 [&>[role=status]]:mt-3">{items}</div>
            </section>
            {summary && <aside aria-label="Cart summary and tools" className={styles.sidebar}>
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
      <FolioPaper compact presentation="cart">
        <h2 className="font-serif text-[2rem] leading-tight">Order summary</h2>
        <Skeleton className="h-4 w-28" />
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-customer-border/25 pt-3">
          <span className="text-sm">Estimated total</span>
          <Skeleton className="h-6 w-20" />
        </div>
        <Skeleton className="mt-2 h-7 w-36 max-w-full" />
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-3 w-2/3" />
      </FolioPaper>
      <div className="flex min-h-12 items-center gap-2 border-y border-customer-border/30 px-2 text-sm font-semibold">Add a saved design</div>
    </>} />
  </>;
}

export function EmptyCart() {
  return <div className="mx-auto max-w-lg px-4 py-10 text-center sm:py-14">
    <ShoppingBag size={29} strokeWidth={1.3} aria-hidden className="mx-auto text-customer-warning" />
    <h2 className="mt-4 font-serif text-4xl">Your bag is empty.</h2>
    <p className="mt-2 text-sm text-customer-muted">Find a design that feels like you, and make it your own.</p>
    <Button asChild variant="customer-primary" size="customer" className="mt-5">
      <Link href="/collection">Explore collection</Link>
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

export function CartSummary({ selected, items, total, preview, disabled, checking, savedEstimate, blocker, bagCount }: {
  selected: string[]; items: readonly CartBillItem[]; total: number | null; preview: boolean; disabled: boolean; checking: boolean;
  savedEstimate: boolean; blocker?: string; bagCount?: number;
}) {
  const lunar = useLunarCampaign();
  const hintId = useId();
  const dockHintId = useId();
  const helper = !selected.length ? "Select a ring to continue." : blocker ??
    (checking ? "Checking the latest prices. The bill shows your last known estimates."
      : disabled ? "Checkout will be available when your cart is ready." : savedEstimate
        ? "The bill shows your last known estimates. We’ll check the latest prices at checkout."
        : "Delivery and final prices are confirmed at checkout.");
  const destination = selected.length > 0 && !blocker && !disabled && !checking ? cartCheckoutHref(selected) : undefined;
  const action = { count: selected.length, href: destination === "/cart" ? undefined : destination, hintId,
    rememberSelection() {
      const current = new URL(window.location.href);
      current.searchParams.delete("ring");
      for (const id of selected) current.searchParams.append("ring", id);
      window.history.replaceState(window.history.state, "", current);
    },
  };
  const pricing = preview && total !== null && items.length === selected.length
    ? checkoutPreviewPricing(items.flatMap(({ estimatedPrice }) => estimatedPrice === null ? []
      : [{ amount: estimatedPrice, campaignEligible: true }]), lunar, { state: "pending" })
    : undefined;
  const document: FolioDocument = { kind: "cart-estimate", merchandise: pricing?.netMerchandiseTotal ?? total, preview: pricing };
  const byId = new Map(items.map((item) => [item.draftId, item]));
  const bill = { document, items: checkoutBillItems(items), thumbnail: ({ id }: { id: string }) => {
    const item = byId.get(id);
    return <CheckoutRingThumbnail design={item?.preview} materialName={item?.materialName} />;
  } };
  return <>
    <FolioBill {...bill} compact presentation="cart" title="Order summary" bagCount={bagCount}
      previewAction={<FolioBillDialog {...bill} title="Price breakdown"
        trigger={<Button variant="customer-tertiary" size="customer" className={styles.billLink}>View full bill</Button>} />}
      actions={<div className={styles.receiptActions}>
      <CartCheckoutAction {...action} />
      <p id={hintId} className={styles.receiptHint} role="status">{helper}</p>
    </div>} />
    <div className={styles.dock} data-cart-dock="" role="region" aria-label="Checkout shortcut">
      <div className={styles.dockTotals}>
        <p>{selected.length} selected · Merchandise estimate</p>
        {document.merchandise === null ? <span>{selected.length ? "Estimate unavailable" : "—"}</span>
          : <PriceAmount key={document.merchandise} amount={document.merchandise} variant="display" compactCurrency className={styles.dockAmount} />}
      </div>
      <CartCheckoutAction {...action} hintId={action.href ? hintId : dockHintId} />
      {!action.href && <p id={dockHintId} className={styles.dockHint}>{helper}</p>}
    </div>
  </>;
}

function CartCheckoutAction({ count, href, hintId, rememberSelection }: { count: number; href?: string; hintId: string; rememberSelection: () => void }) {
  const label = count > 0 ? `Checkout (${count})` : "Checkout";
  return href
    ? <Button asChild variant="customer-purchase" size="customer-lg" className={styles.checkoutAction}>
      <Link href={href} aria-describedby={hintId} onNavigate={rememberSelection}>{label}</Link>
    </Button>
    : <Button type="button" disabled aria-describedby={hintId} variant="customer-purchase" size="customer-lg" className={styles.checkoutAction}>{label}</Button>;
}
