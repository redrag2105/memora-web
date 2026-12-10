"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { estimateFirstDeposit, type CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCheckoutQuotePreview } from "./cart-checkout-quote";
import { ringPhysicalDetails, RingMetadata } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

export type CheckoutItem = {
  draftId: string; templateCode?: string; templateName: string; materialName: string; targetSize: number; estimatedPrice: number;
  personalizationPackage: PublicRingPackage; memoryEnabled?: boolean; gemstoneCount?: number; hasMaintenance?: boolean;
  maintenancePlan?: string;
  preview?: DesignPreviewDescriptor;
};

export function CheckoutSummary({ items, quote }: { items: CheckoutItem[]; quote?: CartCheckoutQuote }) {
  const [expanded, setExpanded] = useState(false);
  const title = useId();
  const detailId = useId();
  const knownEstimate = items.every(({ estimatedPrice }) => estimatedPrice > 0)
    ? items.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0) : undefined;
  const total = quote?.finalTotal ?? knownEstimate;
  const deposit = quote && estimateFirstDeposit(quote);
  const allNone = items.every(({ personalizationPackage }) => personalizationPackage === "NONE");
  return <aside aria-labelledby={title} className="min-w-0 border-t border-ring-accent/55 bg-ring-background-warm px-4 py-3 sm:p-5 lg:col-start-2 lg:row-start-1">
    <h2 id={title} className="mb-2 font-serif text-[1.65rem] leading-tight sm:text-[1.8rem]">Order summary</h2>
    <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-customer-border/30 pt-2.5" aria-live="polite">
      <dt className="text-sm text-customer-muted">{quote?.autoFinalQuoteEligible ? "Current checkout total" : quote ? "Estimated total" : "Saved estimate"}</dt>
      <dd className="font-serif text-2xl font-semibold wrap-anywhere tabular-nums">{total === undefined ? "—" : formatVND(total)}</dd>
    </dl>
    <button type="button" className={cn(customerUi.focus, "mt-1 flex min-h-11 w-full cursor-pointer items-center justify-between rounded-sm border-t border-customer-border/25 text-sm font-medium lg:hidden")}
      aria-expanded={expanded} aria-controls={detailId} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Hide order details" : "View order details"} <ChevronDown size={16} aria-hidden className={cn("motion-safe:transition-transform", expanded && "rotate-180")} />
    </button>
    <div id={detailId} className={cn(expanded ? "block" : "hidden", "lg:block")}>
      <ul aria-label="Selected designs" className="mt-2 divide-y divide-customer-border/30 border-y border-customer-border/30">
        {items.map((item) => {
          const services = [
            item.personalizationPackage !== "NONE" && publicRingPackageNames[item.personalizationPackage],
            item.memoryEnabled && (item.personalizationPackage === "SOUNDWAVE" ? "Digital Memory with WebAR" : "Digital Memory"),
            item.hasMaintenance && (item.maintenancePlan ? retailCarePlanLabel : "Care plan included"),
          ].filter((value): value is string => Boolean(value));
          return <li key={item.draftId} className="grid min-w-0 grid-cols-[3.75rem_minmax(0,1fr)] gap-3 py-3 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
            <ConfiguredDesignThumbnail design={item.preview} className="w-full self-start bg-customer-surface" />
            <div className="min-w-0">
              <h3 className="mb-1 font-serif text-xl leading-tight font-medium wrap-anywhere">{item.templateName}</h3>
              <RingMetadata physical={ringPhysicalDetails(item.materialName, item.targetSize, item.gemstoneCount)} services={services} />
              <p className="mt-1 text-sm font-semibold tabular-nums">{item.estimatedPrice > 0 ? formatVND(item.estimatedPrice) : "Estimate unavailable"}</p>
            </div>
          </li>;
        })}
      </ul>
      {quote && <CartCheckoutQuotePreview quote={quote} items={items} />}
    </div>
    <section aria-label="First deposit" className="mt-2 border-t border-customer-border/35 pt-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-sans text-sm font-semibold">{deposit !== undefined ? "Estimated first deposit · 30%" : "First deposit · 30%"}</h3>
        {deposit !== undefined && <span className="font-semibold wrap-anywhere tabular-nums">{formatVND(deposit)}</span>}
      </div>
      <p className="mt-1 leading-relaxed text-customer-muted">{allNone
        ? "Pay with PayOS from your order within 24 hours of confirming the final quote."
        : "Pay with PayOS from your order after it is placed."}</p>
    </section>
  </aside>;
}
