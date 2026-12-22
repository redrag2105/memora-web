"use client";

import { useId, useState } from "react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { FolioBill, type FolioItem } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { LunarPreviewFigures, LunarTicketHeader } from "@/components/ui/lunar-ticket";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { estimateFirstDeposit, type CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { customerUi } from "@/lib/ui/memora-tw";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { ringPhysicalDetails } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import styles from "./checkout.module.css";

export type CheckoutItem = {
  draftId: string; templateCode?: string; templateName: string; materialName: string; targetSize: number; estimatedPrice: number;
  personalizationPackage: PublicRingPackage; memoryEnabled?: boolean; gemstoneCount?: number; hasMaintenance?: boolean;
  maintenancePlan?: string;
  preview?: DesignPreviewDescriptor;
};

const chargeLabels = {
  RING_BLANK: "Base ring",
  GEMSTONE: "Gemstone",
  RESIZE: "Size adjustment",
  PERSONALIZATION: "Personalization",
  MAINTENANCE_PLAN: "Care plan",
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

export function CheckoutSummary({ items, quote, editHref, placementUnavailable, receiving }: {
  items: CheckoutItem[]; quote?: CartCheckoutQuote; editHref?: string; placementUnavailable?: boolean;
  receiving?: "pickup" | "delivery";
}) {
  const productId = useId();
  const [expanded, setExpanded] = useState(false);
  const byDraft = new Map(items.map((item) => [item.draftId, item]));
  const billItems: FolioItem[] = items.map((item) => {
    const services = [
      item.personalizationPackage === "NONE" ? "No engraving" : publicRingPackageNames[item.personalizationPackage],
      item.memoryEnabled && "Digital Memory and WebAR",
      item.hasMaintenance && (item.maintenancePlan ? retailCarePlanLabel : "Care plan included"),
    ].filter((value): value is string => Boolean(value));
    const lines = quote?.rings.find(({ draftId }) => draftId === item.draftId)?.lines;
    return {
      id: item.draftId,
      name: item.templateName,
      metadata: [...ringPhysicalDetails(item.materialName, item.targetSize, item.gemstoneCount ?? item.preview?.stones.length), ...services],
      quantity: 1,
      amount: item.estimatedPrice > 0 || lines ? item.estimatedPrice : null,
      lines: lines?.map(({ componentType, amount }, index) => ({ id: `${componentType}:${index}`, label: chargeLabels[componentType], amount })),
    };
  });
  const knownEstimate = items.every(({ estimatedPrice }) => estimatedPrice > 0)
    ? items.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0) : null;
  const deposit = quote?.autoFinalQuoteEligible && !placementUnavailable ? estimateFirstDeposit(quote) : undefined;
  const delivery = {
    id: "delivery",
    label: receiving === "pickup" ? "Store pickup" : "Delivery fee",
    amount: receiving && quote ? quote.deliveryAmount : null,
    unavailableLabel: "Pending confirmation",
  };
  const document: FolioDocument = quote ? {
    kind: "reviewed-quote",
    lines: [delivery],
    reviewedTotal: quote.finalTotal,
    provisional: !quote.autoFinalQuoteEligible,
    depositEstimate: deposit === undefined ? null : { amount: deposit, remaining: quote.finalTotal - deposit },
  } : { kind: "checkout-estimate", estimatedTotal: knownEstimate, saved: true, lines: [delivery] };

  const lunarMode = useLunarCampaign();
  const lunarPrice = lunarPreviewPrice(lunarMode, placementUnavailable ? undefined : quote?.finalTotal);
  function thumbnail({ id }: FolioItem) {
    const item = byDraft.get(id);
    const design = item?.preview;
    return <ConfiguredDesignThumbnail design={design}
      fallbackImage={design && item && orderRingThumbnailPath({ ...design, stones: [] }, item.materialName)} className="w-full" />;
  }
  function itemDetail({ id }: FolioItem) {
    const design = byDraft.get(id)?.preview;
    return design?.stones.length ? <CheckoutStones design={design} /> : null;
  }

  const bill = { document, items: billItems, thumbnail };
  return <div className={styles.billRegion}>
    <FolioBill {...bill} compact title="Order summary"
      productDisclosure={{ id: productId, expanded, onToggle: () => setExpanded(!expanded) }} actions={<>
      {editHref && <Button asChild variant="customer-tertiary" size="customer"><Link href={editHref}>Edit ring</Link></Button>}
      <FolioBillDialog {...bill} itemDetail={itemDetail} title={quote ? "Price breakdown" : "Order summary"}
        trigger={<Button variant="customer-secondary" size="customer">View full bill</Button>} />
    </>} />
    {!placementUnavailable && <p className="text-xs leading-relaxed text-customer-muted">Your confirmed deposit and payment deadline appear after the order is placed.</p>}
    {lunarMode && <details className={styles.lunarPreview}>
      <summary className={customerUi.disclosure}>Lunar campaign preview</summary>
      <LunarTicketHeader mode={lunarMode} />
      {lunarPrice && <LunarPreviewFigures price={lunarPrice} showDeposit={deposit !== undefined} />}
    </details>}
  </div>;
}
