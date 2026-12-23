"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FolioPaper, FolioSurface } from "@/components/ui/folio";
import { cartSelectionHref } from "@/lib/catalog/studio-retail";
import { preparePresetCheckoutEdit } from "@/lib/catalog/preset-checkout-return";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import type { CheckoutPreviewPricing } from "@/lib/catalog/checkout-preview-pricing";
import { cn } from "@/lib/utils";
import { CheckoutSummary, type CheckoutItem } from "./checkout-summary";
import { useCheckoutMotion } from "./use-checkout-motion";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import { CheckoutProgress, type CheckoutStage } from "./checkout-progress";
import styles from "./checkout.module.css";

export const checkoutLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });

export function CheckoutFrame({ items = [], quote, children, origin, scope, loading, studioReturnHref, placementUnavailable, requestedDraftId,
  stage = "details", orderHref, orderLocked, orderSummary, transactionAction, onBack, preview, receiving, previewPricing, cartReturnHref }: {
  items?: CheckoutItem[]; quote?: CartCheckoutQuote; children: ReactNode; origin?: "studio" | "custom"; scope?: "guest" | "account";
  loading?: boolean; studioReturnHref?: string; cartReturnHref?: string;
  placementUnavailable?: boolean;
  requestedDraftId?: string;
  stage?: CheckoutStage;
  orderHref?: string;
  orderLocked?: boolean;
  orderSummary?: ReactNode;
  transactionAction?: ReactNode;
  onBack?: () => void;
  preview?: boolean;
  receiving?: "pickup" | "delivery";
  previewPricing?: CheckoutPreviewPricing;
}) {
  const motion = useCheckoutMotion(stage, !loading);
  useStorefrontChromeScreen(stage === "complete" ? "checkout-complete" : orderHref || orderLocked ? "payment-processing" : undefined);
  const workspace = useRef<HTMLElement>(null);
  const hasAction = Boolean(transactionAction);
  useEffect(() => {
    const viewport = window.visualViewport;
    const layout = workspace.current;
    if (!viewport || !layout || !hasAction) return;
    const sync = () => {
      const field = document.activeElement;
      const editing = field instanceof HTMLElement && field.matches("input:not([type=radio]):not([type=checkbox]), textarea, [contenteditable=true]");
      layout.toggleAttribute("data-keyboard-open", editing && window.innerHeight - viewport.height > 120);
    };
    viewport.addEventListener("resize", sync);
    layout.addEventListener("focusin", sync);
    layout.addEventListener("focusout", sync);
    sync();
    return () => {
      viewport.removeEventListener("resize", sync);
      layout.removeEventListener("focusin", sync);
      layout.removeEventListener("focusout", sync);
      layout.removeAttribute("data-keyboard-open");
    };
  }, [hasAction]);
  const draftId = items.length === 1 ? items[0].draftId : requestedDraftId;
  const [presetReturn, setPresetReturn] = useState<{ draftId: string; scope?: "guest" | "account"; href: string }>();
  const restore = useEffectEvent((id: string, audience?: "guest" | "account") => {
    const href = preparePresetCheckoutEdit(id, audience);
    if (href) setPresetReturn({ draftId: id, scope: audience, href });
  });
  useEffect(() => { if (draftId) restore(draftId, scope); }, [draftId, scope]);
  if (stage === "complete") return <main className={styles.palette} data-checkout-layout="atelier-folio" data-checkout-stage="complete">
    <FolioSurface checkout>{children}</FolioSurface>
  </main>;
  const presetHref = draftId && presetReturn?.draftId === draftId && presetReturn.scope === scope ? presetReturn.href : undefined;
  const singleStudioRing = origin === "studio" && scope && items.length === 1;
  const back = orderHref ?? studioReturnHref ?? presetHref ?? (singleStudioRing ? `/design/edit/${items[0].draftId}?scope=${scope}`
    : cartReturnHref ?? cartSelectionHref(items.map(({ draftId }) => draftId)));
  const summary = loading ? <CheckoutSummarySkeleton /> : orderSummary ?? (items.length > 0 && <CheckoutSummary items={items} quote={quote}
    editHref={orderLocked || stage !== "details" ? undefined : presetHref ?? (items.length === 1 && scope ? `/design/edit/${items[0].draftId}?scope=${scope}` : undefined)}
    placementUnavailable={placementUnavailable} receiving={receiving} previewPricing={previewPricing}
    showReadiness={stage === "review"} />);
  const heading = orderHref || origin === "custom" && orderLocked ? "Pay your deposit"
    : stage === "review" ? <>One last <em>look.</em></> : <>Your <em>details.</em></>;
  return <main ref={workspace} className={cn(styles.palette, "min-h-dvh text-customer-ink")} data-checkout-layout="atelier-folio"
    data-checkout-stage={stage} data-checkout-origin={origin} data-route-loading={loading ? "Checkout" : undefined}>
    <FolioSurface checkout sidebar={summary && <ReceiptColumn>{summary}</ReceiptColumn>} sidebarLabel="Order summary" header={
      <header className={styles.headerRow} data-checkout-header="">
        {orderLocked ? <span /> : onBack
          ? <button type="button" onClick={onBack} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
            <ArrowLeft aria-hidden className="shrink-0" /> {origin === "custom" && stage === "details" ? "Back to design" : "Back to details"}
          </button> : <Link href={back} className={cn(checkoutLink, "h-auto min-h-11 max-w-full justify-start gap-1.5 px-0 text-left text-xs whitespace-normal sm:text-sm")}>
          <ArrowLeft aria-hidden className="shrink-0" /> {orderHref ? "Order Detail" : presetHref ? "Back to your ring" : studioReturnHref || singleStudioRing ? "Back to design" : "Back to cart"}
        </Link>}
        <MemoraBrandLogo size="sm" variant="ocean" className={styles.headerLogo} />
        {preview ? <span className="justify-self-end text-right text-xs font-medium text-customer-muted">Development preview</span> :
        <span className="flex items-center justify-self-end gap-1.5 text-xs font-medium text-customer-muted">
          <LockKeyhole size={14} aria-hidden /><span className="max-sm:sr-only">Secure checkout</span>
        </span>}
      </header>
    } introduction={
      <div className={styles.introduction}>
        <CheckoutProgress stage={stage} />
        <CustomerPageHeading className={styles.heading}>{heading}</CustomerPageHeading>
        {stage === "details" && !loading && <p className="text-sm text-customer-muted">Choose how you would like to receive your order.</p>}
        {stage === "review" && !orderHref && <p className="text-sm text-customer-muted">Check your details and payment schedule before placing your order.</p>}
      </div>
    }>
      <div ref={motion} className={styles.transaction}>{children}</div>
      {transactionAction && <footer className={styles.actionFooter}>{transactionAction}</footer>}
    </FolioSurface>
  </main>;
}

function ReceiptColumn({ children }: { children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = column.current;
    if (!element) return;
    const measure = () => element.toggleAttribute("data-fits", element.offsetHeight <= document.documentElement.clientHeight - 48);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  return <div ref={column} className={styles.persistentReceipt} data-checkout-receipt="">{children}</div>;
}

function CheckoutSummarySkeleton() {
  return <FolioPaper>
    <MemoraBrandLogo size="sm" variant="ocean" />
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
  </FolioPaper>;
}
