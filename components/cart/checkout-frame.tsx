"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerUtilityFooter } from "@/components/ui/customer-utility-footer";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { studioCartHref } from "@/lib/catalog/studio-retail";
import { readPresetCheckout } from "@/lib/catalog/preset-checkout-return";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CheckoutSummary, type CheckoutItem } from "./checkout-summary";
import { useCheckoutMotion } from "./use-checkout-motion";

export const checkoutLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });

export function CheckoutFrame({ items = [], quote, children, origin, scope, loading, stage = "notice", studioReturnHref, placementUnavailable, requestedDraftId }: {
  items?: CheckoutItem[]; quote?: CartCheckoutQuote; children: ReactNode; origin?: "studio"; scope?: "guest" | "account";
  loading?: boolean; stage?: "notice" | "account" | "details"; studioReturnHref?: string;
  placementUnavailable?: boolean;
  requestedDraftId?: string;
}) {
  const motion = useCheckoutMotion(stage, !loading);
  const draftId = items.length === 1 ? items[0].draftId : requestedDraftId;
  const [presetReturn, setPresetReturn] = useState<{ draftId: string; href: string }>();
  const restore = useEffectEvent((id: string) => {
    const href = readPresetCheckout(id);
    if (href) setPresetReturn({ draftId: id, href });
  });
  useEffect(() => { if (draftId) restore(draftId); }, [draftId]);
  const presetHref = draftId && presetReturn?.draftId === draftId ? presetReturn.href : undefined;
  const singleStudioRing = origin === "studio" && scope && items.length === 1;
  const back = studioReturnHref ?? presetHref ?? (singleStudioRing ? `/design/edit/${items[0].draftId}?scope=${scope}`
    : studioCartHref(items.map(({ draftId }) => draftId)));
  return <main className="flex min-h-dvh flex-col bg-customer-page text-customer-ink" data-route-loading={loading ? "Checkout" : undefined}>
    <header className="border-b border-customer-border/35">
      <div className={cn(customerUi.container, "grid min-h-15 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 sm:min-h-19")}>
        <Link href={back} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
          <ArrowLeft aria-hidden className="shrink-0" /> {studioReturnHref || presetHref || singleStudioRing ? "Back to design" : "Back to cart"}
        </Link>
        <MemoraLogo size="sm" />
      </div>
    </header>
    <div className={cn(customerUi.container, "flex-1 pt-7 pb-10 sm:pt-10 sm:pb-16")}>
      <CustomerPageHeading className="text-4xl sm:text-5xl">Checkout</CustomerPageHeading>
      <div className="mt-5 grid min-w-0 items-start gap-6 sm:mt-7 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,23rem)] lg:gap-x-12">
        {loading ? <CheckoutSummarySkeleton /> : items.length > 0 && <CheckoutSummary items={items} quote={quote} editHref={presetHref} placementUnavailable={placementUnavailable} />}
        <div ref={motion} className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
      </div>
    </div>
    <CustomerUtilityFooter checkout />
  </main>;
}

function CheckoutSummarySkeleton() {
  return <div className="grid gap-3 border-t border-ring-accent/55 bg-ring-background-warm p-4 sm:p-5 lg:col-start-2 lg:row-start-1">
    <h2 className="font-serif text-[1.65rem] leading-tight sm:text-[1.8rem]">Order summary</h2>
    <div className="flex justify-between gap-3 border-t border-customer-border/25 pt-3">
      <Skeleton className="h-4 w-25" />
      <Skeleton className="h-5 w-23" />
    </div>
    <div className="hidden items-center gap-3 lg:flex">
      <Skeleton className="size-17 shrink-0" />
      <div className="grid flex-1 gap-2">
        <Skeleton className="h-4 max-w-36" />
        <Skeleton className="h-3 max-w-25" />
      </div>
    </div>
  </div>;
}
