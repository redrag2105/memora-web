"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { studioCartHref } from "@/lib/catalog/studio-retail";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CheckoutSummary, type CheckoutItem } from "./checkout-summary";
import { useCheckoutMotion } from "./use-checkout-motion";

export const checkoutLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });
const legalLink = cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:underline");

export function CheckoutFrame({ items = [], quote, children, origin, scope, loading, stage = "notice" }: {
  items?: CheckoutItem[]; quote?: CartCheckoutQuote; children: ReactNode; origin?: "studio"; scope?: "guest" | "account";
  loading?: boolean; stage?: "notice" | "account" | "details";
}) {
  const motion = useCheckoutMotion(stage, !loading);
  const singleStudioRing = origin === "studio" && scope && items.length === 1;
  const back = singleStudioRing ? `/design/edit/${items[0].draftId}?scope=${scope}` : studioCartHref(items.map(({ draftId }) => draftId));
  return <main className="flex min-h-svh flex-col bg-customer-page text-customer-ink" data-route-loading={loading ? "Checkout" : undefined}>
    <header className="border-b border-customer-border/35">
      <div className={cn(customerUi.container, "grid min-h-15 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 sm:min-h-19")}>
        <Link href={back} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
          <ArrowLeft aria-hidden className="shrink-0" /> {singleStudioRing ? "Back to design" : "Back to cart"}
        </Link>
        <MemoraLogo size="sm" />
      </div>
    </header>
    <div className={cn(customerUi.container, "flex-1 pt-7 pb-10 sm:pt-10 sm:pb-16")}>
      <CustomerPageHeading className="text-4xl sm:text-5xl">Checkout</CustomerPageHeading>
      <div className="mt-5 grid min-w-0 items-start gap-6 sm:mt-7 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,23rem)] lg:gap-x-12">
        {loading ? <CheckoutSummarySkeleton /> : items.length > 0 && <CheckoutSummary items={items} quote={quote} />}
        <div ref={motion} className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
      </div>
    </div>
    <footer className="border-t border-customer-border/35 bg-ring-background-warm/60 text-xs text-customer-muted">
      <nav aria-label="Checkout policies" className={cn(customerUi.container, "flex flex-wrap gap-x-5 gap-y-0 py-1.5")}>
        <Link className={legalLink} href="/privacy/biometrics" target="_blank">Biometric privacy</Link>
        <Link className={legalLink} href="/privacy/requests" target="_blank">Privacy requests</Link>
      </nav>
    </footer>
  </main>;
}

function CheckoutSummarySkeleton() {
  return <div aria-hidden className="grid gap-3 border-t border-ring-accent/55 bg-ring-background-warm p-4 motion-safe:animate-pulse sm:p-5 lg:col-start-2 lg:row-start-1">
    <div className="h-6 w-35 rounded bg-customer-border/20" />
    <div className="flex justify-between gap-3 border-t border-customer-border/25 pt-3">
      <div className="h-4 w-25 rounded bg-customer-border/20" />
      <div className="h-5 w-23 rounded bg-customer-border/20" />
    </div>
    <div className="hidden items-center gap-3 lg:flex">
      <div className="size-17 shrink-0 rounded bg-customer-border/20" />
      <div className="grid flex-1 gap-2">
        <div className="h-4 max-w-36 rounded bg-customer-border/20" />
        <div className="h-3 max-w-25 rounded bg-customer-border/20" />
      </div>
    </div>
  </div>;
}
