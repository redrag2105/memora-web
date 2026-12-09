"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerState } from "@/components/ui/customer-feedback";
import { cartCheckoutHref } from "@/lib/catalog/studio-retail";
import { cartSelectionMode } from "@/lib/catalog/cart-selection";
import { formatVND } from "@/lib/formatters";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCardSkeleton } from "./cart-item-card";

export const cartAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2.5" });
const summaryPanel = "min-w-0 rounded-[14px] border border-customer-border/35 bg-customer-surface p-5 sm:p-6";

export function CartLayout({ count, notice, toolbar, items, busy, summary }: {
  count?: number; notice?: ReactNode; toolbar?: ReactNode; items: ReactNode; busy?: boolean; summary?: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  const summaryRail = useRef<HTMLElement>(null);
  const hasSummary = Boolean(summary);
  const loaded = count !== undefined;
  useLayoutEffect(() => {
    const rail = summaryRail.current;
    if (!hasSummary || !rail) return;
    const update = (height: number) => rail.style.setProperty("--cart-summary-height", `${height}px`);
    update(rail.offsetHeight);
    const observer = new ResizeObserver(([entry]) => update(entry.borderBoxSize?.[0]?.blockSize ?? rail.offsetHeight));
    observer.observe(rail, { box: "border-box" });
    return () => observer.disconnect();
  }, [hasSummary]);
  useGSAP(() => {
    if (!loaded || !content.current || prefersReducedMotion()) return;
    gsap.fromTo(content.current, { y: 5, opacity: 0.85 }, {
      y: 0, opacity: 1, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform",
    });
  }, { scope: content, dependencies: [loaded], revertOnUpdate: true });
  return (
    <main id="top" className={customerUi.page}>
      <div className={cn(customerUi.container, "max-w-[1240px] pt-3 pb-10 sm:pt-4 sm:pb-14")}>
        <nav aria-label="Breadcrumb" className="flex min-h-11 items-center gap-2.5 text-sm text-customer-muted">
          <Link href="/profile" className={cn(customerUi.focus, "rounded-sm hover:text-customer-ink")}>Account</Link>
          <span aria-hidden>/</span><span aria-current="page" className="font-medium text-customer-ink">Cart</span>
        </nav>
        <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2 border-b border-customer-border/30 pt-3 pb-4 sm:pt-5 sm:pb-5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-2">
            <CustomerPageHeading className="text-5xl leading-[.95] font-medium sm:text-6xl lg:text-[4.25rem]">Your cart</CustomerPageHeading>
            {count !== undefined && count > 0 && <p className="text-sm text-customer-muted">{count} {count === 1 ? "ring" : "rings"}</p>}
          </div>
          <Link href="/collection" className={cartAction}>Continue shopping <ArrowRight aria-hidden size={16} /></Link>
        </header>
        <div ref={content} className="mt-5 min-w-0 sm:mt-6">
          {notice && <div className="mb-4">{notice}</div>}
          {toolbar && <div className={cn("mb-2 min-w-0", summary && "min-[960px]:grid min-[960px]:grid-cols-[minmax(0,1.85fr)_minmax(18rem,1fr)] min-[960px]:gap-x-6 lg:gap-x-8")}>
            <div className="min-w-0">{toolbar}</div>
          </div>}
          <div className={cn("grid min-w-0 gap-6", summary &&
            "min-[960px]:grid-cols-[minmax(0,1.85fr)_minmax(18rem,1fr)] lg:gap-x-8")}>
            <section aria-label="Cart items" aria-busy={busy} className="min-w-0 space-y-3">{items}</section>
            {summary && <aside ref={summaryRail} aria-label="Cart summary and tools"
              className="grid min-w-0 self-start gap-3 [@media(min-width:960px)_and_(min-height:760px)]:sticky [@media(min-width:960px)_and_(min-height:760px)]:top-[min(6rem,calc(100dvh_-_var(--cart-summary-height,0px)_-_1rem))]">
              {summary}
            </aside>}
          </div>
        </div>
      </div>
    </main>
  );
}

export function CartSkeleton({ guest = false }: { guest?: boolean } = {}) {
  return <>
    <span role="status" className="sr-only">Loading your cart…</span>
    <CartLayout busy notice={guest && (
      <div aria-hidden className="grid gap-2 rounded-[14px] border border-customer-border/30 bg-customer-surface px-4 py-4 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]">
        <span className="h-4 w-40 rounded bg-customer-disabled" />
        <span className="h-4 w-60 max-w-full rounded bg-customer-disabled" />
      </div>
    )} toolbar={
      <div aria-hidden className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]">
        <span className="h-6 w-24 rounded bg-customer-disabled" />
        <div className="flex h-11 items-center gap-3">
          <span className="size-4 rounded bg-customer-disabled" />
          <span className="h-4 w-16 rounded bg-customer-disabled" />
          <span className="h-5 w-28 rounded bg-customer-disabled" />
        </div>
      </div>
    } items={<><CartCardSkeleton /><CartCardSkeleton /></>} summary={<>
      <div aria-hidden className={cn(summaryPanel, "grid gap-3 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]")}>
        <span className="h-7 w-40 rounded bg-customer-disabled" />
        <span className="h-4 w-28 rounded bg-customer-disabled" />
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-customer-border/25 pt-3">
          <span className="h-4 w-24 rounded bg-customer-disabled" />
          <span className="h-6 w-20 rounded bg-customer-disabled" />
        </div>
        <span className="h-11 w-full rounded-lg bg-customer-disabled" />
        <span className="mx-auto h-3 w-2/3 rounded bg-customer-disabled" />
      </div>
      <div aria-hidden className="h-[4.5rem] rounded-[14px] border border-customer-border/30 bg-customer-disabled" />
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

export function CartSummary({ selected, total, disabled, checking, blocker }: {
  selected: string[]; total: number | null; disabled: boolean; checking: boolean; blocker?: string;
}) {
  const label = <>Continue to checkout <ArrowRight size={16} aria-hidden /></>;
  const mode = cartSelectionMode(selected.length);
  const excess = selected.length - 2;
  const helper = mode === "EMPTY" ? "Select a ring to continue."
    : mode === "BULK_ONLY" ? `Up to two rings per order. Deselect ${excess} ${excess === 1 ? "ring" : "rings"} to continue.`
      : blocker ?? (checking ? "Checking the latest price…"
        : disabled ? "Checkout will be available when your cart is ready." : "We’ll check the latest price at checkout.");
  const href = mode === "CHECKOUT" && !blocker && !disabled && !checking && cartCheckoutHref(selected);
  return <div className={summaryPanel}>
    <h2 className="font-serif text-3xl">Order summary</h2>
    <p className="mt-1 text-sm text-customer-muted">{selected.length ? `${selected.length} ${selected.length === 1 ? "ring" : "rings"} selected` : "No rings selected"}</p>
    <div className="my-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-customer-border/25 pt-3" aria-live="polite">
      <span className="text-sm text-customer-muted">Estimated total</span>
      <span className="min-w-0 text-xl font-semibold wrap-anywhere tabular-nums">{total === null ? "—" : formatVND(total)}</span>
    </div>
    {href && href !== "/cart" ?
      <Button asChild variant="customer-primary" size="customer" className="w-full">
        <Link href={href}>{label}</Link>
      </Button> :
      <Button type="button" disabled variant="customer-primary" size="customer" className="w-full">{label}</Button>}
    <p className={cn("mt-2.5 text-center text-sm", mode === "BULK_ONLY" ? "text-customer-warning" : "text-customer-muted")}
      role="status">{helper}</p>
  </div>;
}
