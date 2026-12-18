"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { studioCartHref } from "@/lib/catalog/studio-retail";
import { preparePresetCheckoutEdit } from "@/lib/catalog/preset-checkout-return";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { cn } from "@/lib/utils";
import { CheckoutSummary, type CheckoutItem } from "./checkout-summary";
import { useCheckoutMotion } from "./use-checkout-motion";
import { CheckoutProgress, type CheckoutStage } from "./checkout-progress";
import styles from "./checkout.module.css";

export const checkoutLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });

export function CheckoutFrame({ items = [], quote, children, origin, scope, loading, studioReturnHref, placementUnavailable, requestedDraftId,
  stage = "details", orderHref, orderLocked, summaryAction, afterSummary, onBack, preview }: {
  items?: CheckoutItem[]; quote?: CartCheckoutQuote; children: ReactNode; origin?: "studio"; scope?: "guest" | "account";
  loading?: boolean; studioReturnHref?: string;
  placementUnavailable?: boolean;
  requestedDraftId?: string;
  stage?: CheckoutStage;
  orderHref?: string;
  orderLocked?: boolean;
  summaryAction?: ReactNode;
  afterSummary?: ReactNode;
  onBack?: () => void;
  preview?: boolean;
}) {
  const motion = useCheckoutMotion("checkout", !loading);
  const draftId = items.length === 1 ? items[0].draftId : requestedDraftId;
  const [presetReturn, setPresetReturn] = useState<{ draftId: string; scope?: "guest" | "account"; href: string }>();
  const restore = useEffectEvent((id: string, audience?: "guest" | "account") => {
    const href = preparePresetCheckoutEdit(id, audience);
    if (href) setPresetReturn({ draftId: id, scope: audience, href });
  });
  useEffect(() => { if (draftId) restore(draftId, scope); }, [draftId, scope]);
  const presetHref = draftId && presetReturn?.draftId === draftId && presetReturn.scope === scope ? presetReturn.href : undefined;
  const singleStudioRing = origin === "studio" && scope && items.length === 1;
  const back = orderHref ?? studioReturnHref ?? presetHref ?? (singleStudioRing ? `/design/edit/${items[0].draftId}?scope=${scope}`
    : studioCartHref(items.map(({ draftId }) => draftId)));
  return <main className={cn(styles.palette, styles.shell, "min-h-dvh text-customer-ink")} data-route-loading={loading ? "Checkout" : undefined}>
    <header className={styles.header} data-checkout-header="">
      <div className={cn(styles.container, styles.headerRow)}>
        {orderLocked ? <span /> : onBack
          ? <button type="button" onClick={onBack} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
            <ArrowLeft aria-hidden className="shrink-0" /> Back to details
          </button> : <Link href={back} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
          <ArrowLeft aria-hidden className="shrink-0" /> {orderHref ? "Order Detail" : presetHref ? "Back to your ring" : studioReturnHref || singleStudioRing ? "Back to design" : "Back to cart"}
        </Link>}
        <MemoraBrandLogo size="sm" variant="ocean" />
        {preview ? <span className="justify-self-end text-right text-xs font-medium text-customer-muted">Development preview</span> :
        <span className="flex items-center justify-self-end gap-1.5 text-xs font-medium text-customer-muted">
          <LockKeyhole size={14} aria-hidden /><span className="max-sm:sr-only">Secure checkout</span>
        </span>}
      </div>
    </header>
    <div className={cn(styles.container, "pt-7 pb-14 sm:pt-11 sm:pb-20")}>
      <div className={styles.headingRow}>
        <div>
          <CustomerPageHeading className={styles.heading}>{stage === "review" ? "Review your order" : "Checkout"}</CustomerPageHeading>
          {stage === "review" && <p className="mt-2 text-sm text-customer-muted">One last look before making it yours.</p>}
        </div>
        <CheckoutProgress stage={stage} />
      </div>
      <div data-checkout-stage={stage} className={cn(orderHref || stage === "complete" ? "mx-auto max-w-[43rem]" : styles.layout, "mt-7 sm:mt-9")}>
        {loading && !orderHref ? <CheckoutSummarySkeleton /> : items.length > 0 && <CheckoutSummary items={items} quote={quote}
          editHref={orderLocked || stage !== "details" ? undefined : presetHref ?? (items.length === 1 && scope ? `/design/edit/${items[0].draftId}?scope=${scope}` : undefined)}
          placementUnavailable={placementUnavailable} review={stage === "review"} action={summaryAction} />}
        <div ref={motion} className={cn(styles.details, "min-w-0")}>{children}</div>
        {afterSummary}
      </div>
    </div>
  </main>;
}

function CheckoutSummarySkeleton() {
  return <div className={cn(styles.summary, "grid gap-3")}>
    <h2 className={styles.sectionTitle}>Order summary</h2>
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
