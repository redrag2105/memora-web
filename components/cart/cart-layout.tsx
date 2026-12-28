"use client";

import { useEffect, useId, useRef, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowLeft, ArrowRight, ChevronDown, ShoppingBag } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerState } from "@/components/ui/customer-feedback";
import { FolioBill, FolioPaper } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { PriceAmount } from "@/components/ui/price-amount";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { Skeleton } from "@/components/ui/skeleton";
import { cartCheckoutHref, studioReturnDestination } from "@/lib/catalog/studio-retail";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCardSkeleton } from "./cart-item-card";
import { useCheckoutMotion } from "./use-checkout-motion";
import { checkoutBillItems } from "./checkout-summary";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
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
            <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-sm text-customer-muted">
              <Link href="/collection" className="hover:underline">Collection</Link>
              <span aria-hidden>/</span>
              <span aria-current="page">Shopping Bag</span>
            </nav>
            <CustomerPageHeading className={styles.title} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>Your shopping bag</CustomerPageHeading>
            {count !== undefined && <p className="mt-2 text-sm text-customer-muted">{count} {count === 1 ? "ring" : "rings"} in your bag</p>}
            {loading && <Skeleton className="mt-2 h-5 w-24" />}
          </div>
          <Link href={studio ?? "/collection"} className={cn(cartAction, styles.headerLink)}>
            {studio && <ArrowLeft aria-hidden />}{studio ? "Continue designing" : "Continue shopping"}
            {!studio && <ArrowRight aria-hidden />}
          </Link>
        </header>
        <div className={styles.workspace}>
          <div className={styles.layout} data-summary={summary ? "" : undefined}>
            <section aria-label="Cart items" aria-busy={busy} className="min-w-0">
              {notice && <div className={styles.notice}>{notice}</div>}
              {toolbar}
              <div className="min-w-0 [&>[role=alert]]:mt-3 [&>[role=status]]:mt-3">{items}</div>
            </section>
            {summary && <CartSidebar loading={loading}>{summary}</CartSidebar>}
          </div>
        </div>
      </div>
    </main>
  );
}

function CartSidebar({ children, loading }: { children: ReactNode; loading?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const sidebar = ref.current;
    if (!sidebar) return;
    const measure = () => {
      const inset = parseFloat(getComputedStyle(sidebar).top) || 0;
      sidebar.toggleAttribute("data-fits", sidebar.offsetHeight + inset + 16 <= window.innerHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(sidebar);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return <aside ref={ref} aria-label="Cart summary and tools" className={styles.sidebar}>
    {children}
    {!loading && <div className={styles.designsLink}>
      <div><h2>My Designs</h2><p>Find drafts you saved on this device.</p></div>
      <Link href="/account/designs?resume=1" className={cartAction}>View My Designs <ArrowRight aria-hidden /></Link>
    </div>}
  </aside>;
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
          <Skeleton className="h-4 w-36" />
        </div>
        <Skeleton className="mt-2 h-7 w-36 max-w-full" />
        <Skeleton className="h-12 w-full rounded-lg max-[959px]:hidden" />
        <Skeleton className="h-3 w-2/3" />
      </FolioPaper>
      <div aria-hidden className="flex min-h-12 items-center border-t border-customer-border/30 px-2"><Skeleton className="h-4 w-32" /></div>
    </>} />
  </>;
}

export function EmptyCart() {
  return <div className="mx-auto max-w-lg px-4 py-10 text-center sm:py-14">
    <ShoppingBag size={29} strokeWidth={1.3} aria-hidden className="mx-auto text-customer-warning" />
    <h2 className="mt-4 font-serif text-4xl">Your bag is empty.</h2>
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
      <Button asChild variant="customer-primary" size="customer"><Link href="/collection">Explore collection</Link></Button>
      <Button asChild variant="customer-secondary" size="customer"><Link href="/account/designs">My Designs</Link></Button>
    </div>
  </div>;
}

export function CartError({ message, children }: { message?: string; children: ReactNode }) {
  return <div className="mx-auto max-w-lg py-5 text-center [&_div]:justify-center">
    <CustomerState title="We couldn't load your cart." description={message ?? "Please try again to retrieve your saved rings."} error>
      {children}
    </CustomerState>
  </div>;
}

export function CartSummary({ selected, items, total, disabled, checking, retryPrices, blocker, bagCount }: {
  selected: string[]; items: readonly CartBillItem[]; total: number | null; disabled: boolean; checking: boolean;
  retryPrices?: () => void; blocker?: string; bagCount?: number;
}) {
  const hintId = useId();
  const dockHintId = useId();
  const helper = !selected.length ? "Select a ring to continue." : blocker ??
    (checking ? "Checking the latest prices."
      : disabled ? "Checkout will be available when your cart is ready."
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
  const document: FolioDocument = { kind: "cart-estimate", merchandise: checking ? null : total, noSelection: selected.length === 0, checking };
  const previews = new Map(items.map((item) => [item.draftId, item.preview]));
  const bill = { document, items: checkoutBillItems(items), thumbnail: ({ id }: { id: string }) => {
    return <ConfiguredDesignThumbnail design={previews.get(id)} className="w-full" />;
  } };
  return <>
    <FolioBill {...bill} compact presentation="cart" title="Order summary" bagCount={bagCount} selectedCount={selected.length}
      cartItems={items.length > 0 && <details className={styles.selectedItems}>
        <summary className={customerUi.focus}>Selected items <span>{items.length} <ChevronDown aria-hidden /></span></summary>
        <ul>{items.map(({ draftId, templateName, estimatedPrice }) => <li key={draftId}>
          <span>{templateName}</span><PriceAmount amount={estimatedPrice} fallback="Pending estimate" />
        </li>)}</ul>
      </details>}
      actions={<div className={styles.receiptActions}>
        {items.length > 0 && <FolioBillDialog {...bill} title="Price breakdown"
          trigger={<Button variant="customer-tertiary" size="customer" className={styles.billLink}>View full bill</Button>} />}
        <div className={styles.receiptCheckout}><CartCheckoutAction {...action} /></div>
        <p id={hintId} className={cn(styles.receiptHint, !action.href && styles.duplicateHint)} role="status">{helper}</p>
        {retryPrices && <Button type="button" variant="customer-secondary" size="customer" disabled={disabled || checking}
          className="justify-self-start" onClick={retryPrices}>Check prices again</Button>}
      </div>} />
    <div className={styles.dock} data-cart-dock="" role="region" aria-label="Checkout shortcut">
      <div className={styles.dockTotals}>
        <p>{selected.length > 0 ? "Merchandise estimate" : "No rings selected"}</p>
        {selected.length === 0 ? <span aria-hidden>—</span> : document.merchandise === null ? <span>{checking ? "Checking estimate…" : "Estimate unavailable"}</span>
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
