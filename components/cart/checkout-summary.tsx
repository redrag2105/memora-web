"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { LunarPreviewFigures, LunarTicketHeader } from "@/components/ui/lunar-ticket";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { estimateFirstDeposit, type CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { CartCheckoutQuotePreview } from "./cart-checkout-quote";
import { ringPhysicalDetails, RingMetadata } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import styles from "./checkout.module.css";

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
  const summary = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = summary.current;
    if (!element) return;
    const measure = () => element.toggleAttribute("data-fits", element.offsetHeight + 48 <= document.documentElement.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  const title = useId();
  const detailId = useId();
  const knownEstimate = items.every(({ estimatedPrice }) => estimatedPrice > 0)
    ? items.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0) : undefined;
  const total = quote?.finalTotal ?? knownEstimate;
  const deposit = quote?.autoFinalQuoteEligible && !placementUnavailable ? estimateFirstDeposit(quote) : undefined;
  const lunarMode = useLunarCampaign();
  const lunarPrice = lunarPreviewPrice(lunarMode, placementUnavailable ? undefined : quote?.finalTotal);
  return <aside ref={summary} aria-labelledby={title} className={styles.summary} data-seasonal={Boolean(lunarMode) || undefined}>
    {lunarMode && <LunarTicketHeader mode={lunarMode} />}
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
      <h2 id={title} className={styles.sectionTitle}>Order summary</h2>
      {editHref && <Link href={editHref} className={cn(customerUi.focus, "inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4")}>Edit ring</Link>}
    </div>
    <div aria-live="polite">
      {lunarPrice && <div className={styles.lunarPreview}><LunarPreviewFigures price={lunarPrice} showDeposit={deposit !== undefined} /></div>}
      <dl className="border-y border-(--color-customer-border) py-3 text-sm">
        {deposit !== undefined && <div className={cn("flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1", lunarPrice ? "mb-1" : "mb-3")}>
          <dt className="font-semibold">{lunarPrice ? "Current first deposit estimate" : "Estimated first deposit"} <span className="whitespace-nowrap text-customer-muted">· 30%</span></dt>
          <dd className={cn(styles.summaryTotal, lunarPrice ? "font-semibold" : styles.depositAmount)}>{formatVND(deposit)}</dd>
        </div>}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className={deposit === undefined ? "font-semibold" : "text-customer-muted"}>{lunarPrice ? "Current order total" : quote?.autoFinalQuoteEligible ? "Order total" : quote ? "Estimated total" : "Saved estimate"}</dt>
          <dd className={cn(styles.summaryTotal, "font-semibold", deposit === undefined && !lunarPrice && "text-xl")}>{total === undefined ? "—" : formatVND(total)}</dd>
        </div>
        {deposit !== undefined && quote && <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="text-customer-muted">Estimated remaining balance</dt>
          <dd className={styles.summaryTotal}>{formatVND(quote.finalTotal - deposit)}</dd>
        </div>}
      </dl>
    </div>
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
            <ConfiguredDesignThumbnail design={item.preview}
              fallbackImage={item.preview && orderRingThumbnailPath({ ...item.preview, stones: [] }, item.materialName)}
              className="w-full self-start rounded-lg bg-customer-surface" />
            <div className="min-w-0">
              <h3 className="mb-1 font-serif text-xl leading-tight font-medium wrap-anywhere">{item.templateName}</h3>
              <RingMetadata physical={ringPhysicalDetails(item.materialName, item.targetSize, item.preview?.stones.length ? 0 : item.gemstoneCount)} services={services} />
              {item.preview && item.preview.stones.length > 0 && <CheckoutStones design={item.preview} />}
              <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-sm">
                <span className="text-customer-muted">Qty 1</span>
                <span className="font-semibold tabular-nums">{item.estimatedPrice > 0 ? formatVND(item.estimatedPrice) : "Estimate unavailable"}</span>
              </div>
            </div>
          </li>;
        })}
      </ul>
      {quote && <CartCheckoutQuotePreview quote={quote} items={items} initialCheckout />}
    </div>
    {!placementUnavailable && <p className="mt-3 text-xs leading-relaxed text-customer-muted">View your confirmed deposit and payment deadline in Order Detail after placing the order.</p>}
  </aside>;
}
