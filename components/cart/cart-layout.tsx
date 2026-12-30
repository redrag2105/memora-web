"use client";

import { myDesignsPath } from "@/lib/my-designs-location";
import { useContext, useId, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerState } from "@/components/ui/customer-feedback";
import { FolioBillHeader, FolioBillItems, FolioPaper } from "@/components/ui/folio";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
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
import scene from "@/components/ui/customer-scene.module.css";
import commerce from "@/components/ui/luminous-commerce.module.css";
import { CartWorkspaceContext, CartWorkspaceNavigation } from "./cart-workspace-navigation";

export const cartAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });

export function CartLayout({ count, notice, toolbar, items, busy, loading, summary, studioReturn, headingRef, workspaceContent }: {
  count?: number; notice?: ReactNode; toolbar?: ReactNode; items: ReactNode; busy?: boolean; loading?: boolean; summary?: ReactNode;
  studioReturn?: string | null;
  headingRef?: Ref<HTMLHeadingElement>;
  workspaceContent?: ReactNode;
}) {
  const workspace = useContext(CartWorkspaceContext);
  const isBag = workspaceContent === undefined;
  const active = !workspace || !isBag || workspace === "bag";
  const motion = useCheckoutMotion("cart", active && !loading);
  const search = useSearchParams();
  const studio = studioReturnDestination(studioReturn ?? search.get("studio"));
  return (
    <main id={active ? "top" : undefined} hidden={!active} className={cn(customerUi.page, commerce.page, styles.page, isBag && scene.cart)}
      data-route-loading={active && loading ? "Cart" : undefined}>
      <div className={cn(commerce.container, styles.container)}>
        <nav className={commerce.crumb} aria-label="Breadcrumb"><Link href="/collection" className="hover:underline">Collection</Link> / <span aria-current="page">Shopping bag</span></nav>
        <header ref={motion} className={styles.header}>
          <div className="min-w-0">
            <CustomerPageHeading className={commerce.title} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>Your shopping bag</CustomerPageHeading>
            {isBag && count !== undefined && count > 0 && <p className={styles.bagCount}>{count} {count === 1 ? "ring" : "rings"} in your bag</p>}
            {isBag && loading && <Skeleton className="mt-2 h-5 w-24" />}
          </div>
          {isBag && (studio || count !== 0) && <Button asChild variant="customer-secondary" size="customer" className={styles.continueShopping}>
            <Link href={studio ?? "/collection"}>{studio ? "Continue designing" : "Continue shopping"} <ArrowRight aria-hidden /></Link>
          </Button>}
        </header>
        {workspace && active && <CartWorkspaceNavigation tab={workspace} search={search.toString()} />}
        {isBag ? <div className={cn(styles.workspace, scene.cartContent)}>
          <div className={styles.layout} data-summary={summary ? "" : undefined}>
            <section aria-label="Cart items" aria-busy={busy} className="min-w-0">
              {notice && <div className={styles.notice}>{notice}</div>}
              {toolbar}
              <div className="min-w-0 [&>[role=alert]]:mt-3 [&>[role=status]]:mt-3">{items}</div>
              {!workspace && !loading && <div className={styles.libraryLink}>
                <div><h2>My Designs</h2><p>Find the designs you’ve saved in Studio.</p></div>
                <Button asChild variant="customer-secondary" size="customer"><Link href={myDesignsPath}>View designs <ArrowRight aria-hidden /></Link></Button>
              </div>}
            </section>
            {summary && <aside aria-label="Cart summary and tools" className={styles.sidebar}>
              {summary}
            </aside>}
          </div>
        </div> : <section className={styles.workspace}>{workspaceContent}</section>}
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
  return <CustomerState appearance="story" artwork="cart" title="Your bag is empty"
    description="Explore the collection and choose a ring to make your own.">
    <Link href="/collection">Explore collection</Link>
  </CustomerState>;
}

export function CartError({ message, children }: { message?: string; children: ReactNode }) {
  return <CustomerState appearance="story" artwork="cart" title="Bag unavailable"
    description={message ?? "We couldn’t load your saved rings. Please try again."} error>
    {children}
  </CustomerState>;
}

export function CartSummary({ selected, items, total, preview, disabled, checking, savedEstimate, blocker, bagCount, retryPrices }: {
  selected: string[]; items: readonly CartBillItem[]; total: number | null; preview: boolean; disabled: boolean; checking: boolean;
  savedEstimate: boolean; blocker?: string; bagCount?: number; retryPrices: () => void;
}) {
  const lunar = useLunarCampaign();
  const hintId = useId();
  const dockHintId = useId();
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
  return <>
    <div className={styles.receipt}><FolioPaper presentation="cart">
      <FolioBillHeader title="Order summary" count={selected.length} presentation="cart" bagCount={bagCount} />
      {items.length > 0 && <details className={styles.receiptItems}>
        <summary>Selected items <span>{items.length} <ChevronDown size={14} aria-hidden /></span></summary>
        <FolioBillItems {...bill} />
      </details>}
      <div className={styles.receiptTotal}>
        <span>Merchandise estimate</span>
        <PriceAmount amount={document.merchandise} fallback={selected.length && !checking ? "Estimate unavailable" : "—"} variant="display" compactCurrency />
      </div>
      <div className={styles.receiptActions}>
        {items.length > 0 && <FolioBillDialog {...bill} title="Price breakdown"
          trigger={<Button variant="customer-tertiary" size="customer" className={styles.billLink}>View full bill <ArrowRight aria-hidden /></Button>} />}
        {pricing && <small className={styles.receiptHint}>Development pricing preview</small>}
        <CartCheckoutAction {...action} />
        <p id={hintId} className={styles.receiptHint} role="status">{helper}</p>
        {savedEstimate && !checking && <Button type="button" variant="customer-tertiary" size="customer" className={styles.billLink} onClick={retryPrices}>Check prices again</Button>}
      </div>
    </FolioPaper></div>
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
      <Link href={href} aria-describedby={hintId} onNavigate={rememberSelection}>{label}<ArrowUpRight aria-hidden /></Link>
    </Button>
    : <Button type="button" disabled aria-describedby={hintId} variant="customer-purchase" size="customer-lg" className={styles.checkoutAction}>{label}<ArrowUpRight aria-hidden /></Button>;
}
