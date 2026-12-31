"use client";

import { productDeposit } from "@/lib/orders/mainflow";
import { useId, useState } from "react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { FolioBill, type FolioItem } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import type { CheckoutPreviewPricing } from "@/lib/catalog/checkout-preview-pricing";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { ringPhysicalDetails } from "./cart-product";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import styles from "./checkout.module.css";

export type CheckoutItem = {
  draftId: string; templateCode?: string; templateName: string; materialName: string; targetSize: number; estimatedPrice: number;
  personalizationPackage: PublicRingPackage; memoryEnabled?: boolean; gemstoneCount?: number; hasMaintenance?: boolean;
  maintenancePlan?: string;
  quote?: import("@/lib/catalog/account-cart").BagQuote;
  preview?: DesignPreviewDescriptor;
};

const chargeLabels = {
  RING_BLANK: "Base ring",
  GEMSTONE: "Gemstone",
  RESIZE: "Size adjustment",
  PERSONALIZATION: "Personalization",
  MAINTENANCE_PLAN: "Care plan",
};

const sourceReadiness = {
  NONE: undefined,
  FINGERPRINT: "In-store capture required after deposit.",
  SOUNDWAVE: "SoundWave recordings are final in Studio.",
} satisfies Record<PublicRingPackage, string | undefined>;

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

export function CheckoutRingThumbnail({ design, materialName, className = "w-full" }: {
  design?: DesignPreviewDescriptor; materialName?: string; className?: string;
}) {
  return <ConfiguredDesignThumbnail design={design}
    fallbackImage={design && materialName ? orderRingThumbnailPath({ ...design, stones: [] }, materialName) : undefined}
    className={className} />;
}

export function checkoutBillItems(items: readonly (Omit<CheckoutItem, "estimatedPrice"> & { estimatedPrice: number | null })[], quote?: CartCheckoutQuote): FolioItem[] {
  return items.map((item) => {
    const services = [
      item.personalizationPackage === "NONE" ? "No engraving" : `${publicRingPackageNames[item.personalizationPackage]} engraving`,
      item.memoryEnabled && "Digital Memory and WebAR",
      item.hasMaintenance && (item.maintenancePlan ? retailCarePlanLabel : "Care plan included"),
    ].filter((value): value is string => Boolean(value));
    const lines = quote?.rings.find(({ draftId }) => draftId === item.draftId)?.lines;
    return {
      id: item.draftId,
      name: item.templateName,
      metadata: [...ringPhysicalDetails(item.materialName, item.targetSize, item.gemstoneCount ?? item.preview?.stones.length), ...services],
      quantity: 1,
      amount: (item.estimatedPrice ?? 0) > 0 || lines ? item.estimatedPrice : null,
      lines: lines?.map(({ componentType, amount }, index) => ({ id: `${componentType}:${index}`, label: chargeLabels[componentType], amount })),
    };
  });
}

export function CheckoutSummary({ items, quote, editHref, placementUnavailable, receiving, previewPricing, showReadiness }: {
  items: CheckoutItem[]; quote?: CartCheckoutQuote; editHref?: string; placementUnavailable?: boolean;
  receiving?: "pickup" | "delivery";
  previewPricing?: CheckoutPreviewPricing;
  showReadiness?: boolean;
}) {
  const productId = useId();
  const [expanded, setExpanded] = useState(false);
  const byDraft = new Map(items.map((item) => [item.draftId, item]));
  const billItems = checkoutBillItems(items, quote);
  const knownEstimate = items.every(({ estimatedPrice }) => estimatedPrice > 0)
    ? items.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0) : null;
  const delivery = {
    id: "delivery",
    label: receiving === "pickup" ? "Store pickup" : "Delivery fee",
    amount: receiving && quote ? quote.deliveryAmount : null,
    unavailableLabel: "Pending confirmation",
  };
  const document: FolioDocument = previewPricing ? {
    kind: "checkout-preview", pricing: previewPricing, pickup: receiving === "pickup",
  } : quote ? {
    kind: "reviewed-quote",
    lines: [{ id: "subtotal", label: "Merchandise subtotal", amount: quote.finalTotal - quote.deliveryAmount }, delivery],
    reviewedTotal: quote.finalTotal,
    provisional: false,
    depositEstimate: {
      amount: productDeposit(quote.finalTotal - quote.deliveryAmount),
      remaining: quote.finalTotal - productDeposit(quote.finalTotal - quote.deliveryAmount),
    },
  } : { kind: "checkout-estimate", estimatedTotal: knownEstimate, saved: true, lines: [delivery] };

  function thumbnail({ id }: FolioItem) {
    const item = byDraft.get(id);
    return <CheckoutRingThumbnail design={item?.preview} materialName={item?.materialName} />;
  }
  function itemDetail({ id }: FolioItem, compact = false) {
    const item = byDraft.get(id);
    if (!item) return null;
    const readiness = showReadiness && sourceReadiness[item.personalizationPackage];
    const design = item.preview;
    return <>
      {readiness && <p className="mt-1 text-xs text-customer-muted sm:text-sm">{readiness}</p>}
      {(!compact || showReadiness) && design?.stones.length ? <CheckoutStones design={design} /> : null}
    </>;
  }

  const bill = { document, items: billItems, thumbnail };
  return <div className={styles.billRegion}>
    <FolioBill {...bill} compact title="Order summary" itemDetail={showReadiness ? (item) => itemDetail(item, true) : undefined}
      productDisclosure={{ id: productId, expanded, onToggle: () => setExpanded(!expanded) }} actions={<>
      {editHref && <Button asChild variant="customer-tertiary" size="customer"><Link href={editHref}>Edit ring</Link></Button>}
      <FolioBillDialog {...bill} itemDetail={itemDetail} title={quote ? "Price breakdown" : "Order summary"}
        trigger={<Button variant="customer-secondary" size="customer">View full bill</Button>} />
    </>} />
    {!previewPricing && !placementUnavailable &&
      <p className="text-xs leading-relaxed text-customer-muted">Your 50% deposit covers the rings after discounts. Any delivery charge is settled with the balance after quality checks.</p>}
  </div>;
}
