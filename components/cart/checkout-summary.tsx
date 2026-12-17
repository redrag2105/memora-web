"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { estimateFirstDeposit, type CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CartCheckoutQuotePreview } from "./cart-checkout-quote";
import { ringPhysicalDetails, RingMetadata } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

export type CheckoutItem = {
  draftId: string; templateCode?: string; templateName: string; materialName: string; targetSize: number; estimatedPrice: number;
  personalizationPackage: PublicRingPackage; memoryEnabled?: boolean; gemstoneCount?: number; hasMaintenance?: boolean;
  maintenancePlan?: string;
  preview?: DesignPreviewDescriptor;
};

function CheckoutStones({ design }: { design: DesignPreviewDescriptor }) {
  const { data } = useCatalogRequest(designCatalogUrl(design));
  const catalog = studioRingSchema.safeParse(data).data;
  return <dl className="mt-1 grid gap-1 text-xs text-customer-muted sm:text-sm">
    {design.stones.map(({ slotNumber, optionId, certified }) => {
      const options = certified ? catalog?.certifiedOptions : catalog?.standardStones;
      const selected = options?.find((option) => option.variantId === design.variantId && option.slotNumber === slotNumber && option.optionId === optionId);
      return <div key={slotNumber} className="flex flex-wrap items-baseline gap-x-2">
        <dt>{slotNumber === 0 ? "Center stone" : `Setting ${slotNumber}`}</dt>
        <dd className="font-medium wrap-anywhere text-customer-ink">{selected?.name ?? (certified ? "Certified gemstone" : "Gemstone selected")}</dd>
      </div>;
    })}
  </dl>;
}

export function CheckoutSummary({ items, quote, editHref, placementUnavailable }: {
  items: CheckoutItem[]; quote?: CartCheckoutQuote; editHref?: string; placementUnavailable?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const title = useId();
  const detailId = useId();
  const knownEstimate = items.every(({ estimatedPrice }) => estimatedPrice > 0)
    ? items.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0) : undefined;
  const total = quote?.finalTotal ?? knownEstimate;
  const deposit = quote?.autoFinalQuoteEligible && !placementUnavailable ? estimateFirstDeposit(quote) : undefined;
  return <aside aria-labelledby={title} className="min-w-0 rounded-xl border border-ring-accent/40 bg-ring-background-warm px-4 py-3 sm:p-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
      <h2 id={title} className="font-serif text-[1.65rem] leading-tight sm:text-[1.8rem]">Order summary</h2>
      {editHref && <Link href={editHref} className={cn(customerUi.focus, "py-2 text-sm font-semibold underline underline-offset-4")}>Edit ring</Link>}
    </div>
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
            item.personalizationPackage === "NONE" ? "No engraving" : publicRingPackageNames[item.personalizationPackage],
            item.memoryEnabled && "Digital Memory and WebAR",
            item.hasMaintenance && (item.maintenancePlan ? retailCarePlanLabel : "Care plan included"),
          ].filter((value): value is string => Boolean(value));
          return <li key={item.draftId} className="grid min-w-0 grid-cols-[3.75rem_minmax(0,1fr)] gap-3 py-3 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
            <ConfiguredDesignThumbnail design={item.preview} fallbackImage={item.preview && orderRingThumbnailPath(item.preview, item.materialName)}
              className="w-full self-start rounded-lg bg-customer-surface" />
            <div className="min-w-0">
              <h3 className="mb-1 font-serif text-xl leading-tight font-medium wrap-anywhere">{item.templateName}</h3>
              <RingMetadata physical={ringPhysicalDetails(item.materialName, item.targetSize, item.preview?.stones.length ? 0 : item.gemstoneCount)} services={services} />
              {item.preview && item.preview.stones.length > 0 && <CheckoutStones design={item.preview} />}
              <p className="mt-1 text-sm font-semibold tabular-nums">{item.estimatedPrice > 0 ? formatVND(item.estimatedPrice) : "Estimate unavailable"}</p>
            </div>
          </li>;
        })}
      </ul>
      {quote && <CartCheckoutQuotePreview quote={quote} items={items} />}
    </div>
    {!placementUnavailable && <section aria-label="First deposit" className="mt-2 border-t border-customer-border/35 pt-3 text-sm">
      {deposit !== undefined && quote ? <dl className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1 tabular-nums">
        <dt className="font-semibold">Estimated first deposit · 30%</dt><dd className="text-right text-lg font-semibold">{formatVND(deposit)}</dd>
        <dt className="text-customer-muted">Estimated balance</dt><dd className="text-right">{formatVND(quote.finalTotal - deposit)}</dd>
      </dl> : <h3 className="font-sans text-sm font-semibold">First deposit</h3>}
      <p className="mt-1 leading-relaxed text-customer-muted">Order Detail shows the confirmed first deposit and payment deadline after you place the order.</p>
    </section>}
  </aside>;
}
