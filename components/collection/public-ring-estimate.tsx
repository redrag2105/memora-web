"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { PublishedGemstonePanel, PublishedPersonalizationPanel, StudioOption } from "@/components/shop/designer/panels/published-options";
import { PublishedSizePanel } from "@/components/shop/designer/panels/published-size-panel";
import { isStudioSize } from "@/lib/catalog/studio-size";
import type { BioOption } from "@/components/shop-3d/ring-studio-config";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { publicRingPackageNames, type PublicRingPackage, type StandardStoneOption } from "@/lib/catalog/public-catalog";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { retailCarePlanCode, retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { studioEstimateSchema, studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { formatVND } from "@/lib/formatters";
import { useCatalogRequest } from "./use-catalog-request";

const bioByPackage: Record<PublicRingPackage, BioOption> = {
  NONE: "none", FINGERPRINT: "fingerprint", SOUNDWAVE: "soundwave",
};
const unavailable = "The estimate is temporarily unavailable. Please try again.";

export type PublicRingStudioStep = "material" | "size" | "gemstone" | "package" | "ready";
export type StudioRingProgress = {
  material: string;
  size: string;
  packageLabel: string;
  gemstone: string;
  selection?: AccountCartAddSelection;
  estimating: boolean;
  sizeValid: boolean;
  issue?: string;
  estimateError?: string;
  retryEstimate?: () => void;
  stockIssue: boolean;
  stoneIssue: boolean;
  adjustmentNote: string;
  memory?: string;
  care?: string;
};

export function PublicRingEstimate({ ringId, ring, step, saved, seed, onConfiguration, onChangeMaterial }: {
  ringId: string;
  ring: StudioRing;
  step?: PublicRingStudioStep;
  saved: boolean;
  seed?: CartDesignSeed;
  onConfiguration: (id: string, progress: StudioRingProgress) => void;
  onChangeMaterial: () => void;
}) {
  const { templateCode, templateId, variants, defaultVariantId, packages } = ring;
  const initialVariant = defaultVariantId === undefined ? variants[0] : variants.find(({ id }) => id === defaultVariantId);
  const [variantId, setVariantId] = useState(seed?.variantId ?? initialVariant?.id ?? "");
  const [targetSize, setTargetSize] = useState(String(seed?.targetSize ?? initialVariant?.standardSize ?? ""));
  const [personalizationPackage, setPackage] = useState(seed?.personalizationPackage ?? (packages.includes("NONE") ? "NONE" : packages[0]));
  const [selectedStandard, setSelectedStandard] = useState<Pick<StandardStoneOption, "optionId" | "slotNumber"> | undefined>(seed?.standard);
  const [certifiedStone, setCertifiedStone] = useState<CertifiedStoneView | undefined>(seed?.certified);
  const [slotSelection, setSlotSelection] = useState(seed?.certified?.slotNumber);
  const [adjustmentNote, setAdjustmentNote] = useState("");
  const [needsStoneReview, setNeedsStoneReview] = useState(false);
  const [includeCarePlan, setIncludeCarePlan] = useState(seed?.carePlan ?? false);

  const [includeMemory, setIncludeMemory] = useState(seed?.memoryEnabled ?? true);
  const variant = variants.find(({ id }) => id === variantId);
  const size = Number(targetSize);
  const sizeValid = isStudioSize(targetSize, variant);
  const gemstoneRequest = useCatalogRequest(ring.standardStones === undefined
    ? `/api/catalog/studio?ring=${templateId}&part=gemstones` : undefined, undefined, 0, 10_000);
  const retryRing = studioRingSchema.safeParse(gemstoneRequest.data).data;
  const catalog = retryRing?.templateId === templateId && retryRing.standardStones !== undefined ? retryRing : ring;
  const supportedStones = catalog.standardStones?.filter((option) => option.variantId === variantId) ?? [];
  const certifiedSlots = catalog.certifiedSlots.filter((slot) => catalog.certifiedOptions?.some((option) =>
    option.variantId === variantId && option.slotNumber === slot));
  const certifiedSlot = slotSelection !== undefined && certifiedSlots.includes(slotSelection) ? slotSelection : certifiedSlots[0];
  const standard = supportedStones.find((option) =>
    option.optionId === selectedStandard?.optionId && option.slotNumber === selectedStandard.slotNumber && option.inStock !== false);
  const standardOptionId = standard?.optionId;
  const standardSlot = standard?.slotNumber;
  const selectionNeedsReview = needsStoneReview || Boolean(selectedStandard && !standard);
  const materialName = variant?.materialName ?? "";
  const packageLabel = personalizationPackage ? publicRingPackageNames[personalizationPackage] : "Choose a package";
  const gemstoneName = certifiedStone ? `Certificate ${certifiedStone.certificate}` : standard?.name ?? "No gemstone";
  const request = {
    templateCode, templateId, variantId, targetSize: size, personalizationPackage,
    ...(standard && { gemstoneOptionId: standard.optionId, gemstoneSlotNumber: standard.slotNumber }),
    ...(certifiedStone && { certifiedStone: {
      id: certifiedStone.id, optionId: certifiedStone.optionId,
      slotNumber: certifiedStone.slotNumber, priceVersionId: certifiedStone.priceVersionId,
    } }),
    ...(includeCarePlan && { maintenancePlan: retailCarePlanCode }),
  };
  const canEstimate = sizeValid && variant?.inStock !== false && Boolean(personalizationPackage) && !saved &&
    !selectionNeedsReview;
  const estimate = useCatalogRequest(canEstimate ? "/api/catalog/estimate" : undefined, JSON.stringify(request), 250);
  const planEstimate = useCatalogRequest(canEstimate && step === "package" && !includeCarePlan ? "/api/catalog/estimate" : undefined,
    JSON.stringify({ ...request, maintenancePlan: retailCarePlanCode }), 250);
  const planResult = includeCarePlan ? estimate : planEstimate;
  const planFee = studioEstimateSchema.safeParse(planResult.data).data?.carePlan?.fee;
  const planUnpriced = (planResult.data as { code?: string } | undefined)?.code === "plan-unpriced";
  const fingerprintQuote = useCatalogRequest(canEstimate && step === "package" && packages.includes("FINGERPRINT") ? "/api/catalog/estimate" : undefined,
    JSON.stringify({ ...request, personalizationPackage: "FINGERPRINT", maintenancePlan: undefined }), 250);
  const soundWaveQuote = useCatalogRequest(canEstimate && step === "package" && packages.includes("SOUNDWAVE") ? "/api/catalog/estimate" : undefined,
    JSON.stringify({ ...request, personalizationPackage: "SOUNDWAVE", maintenancePlan: undefined }), 250);
  function packageFee(quote: typeof fingerprintQuote) {
    const fee = studioEstimateSchema.safeParse(quote.data).data?.breakdown.personalizationFee;
    return fee !== undefined ? fee > 0 ? `+${formatVND(fee)}` : "Included" : quote.loading ? "Loading price…" : undefined;
  }
  const quote = useMemo(() => studioEstimateSchema.safeParse(estimate.data).data, [estimate.data]);
  const resizeFee = quote?.breakdown.resizeFee;
  const gemstone = quote?.gemstone;
  const quoteMatches = Boolean(canEstimate && !estimate.loading && quote && personalizationPackage &&
    gemstone?.optionId === (certifiedStone?.optionId ?? standardOptionId) &&
    gemstone?.slotNumber === (certifiedStone?.slotNumber ?? standardSlot) &&
    gemstone?.certifiedGemstoneId === certifiedStone?.id && gemstone?.priceVersionId === certifiedStone?.priceVersionId &&
    (!certifiedStone || gemstone?.price === certifiedStone.price) &&
    quote.carePlan?.code === (includeCarePlan ? retailCarePlanCode : undefined) &&
    (personalizationPackage !== "NONE" || quote.breakdown.personalizationFee === 0));
  const estimateError = estimate.error ?? (estimate.data !== undefined && !quoteMatches ? (includeCarePlan && planUnpriced
    ? "Remove the care plan to get a current estimate." : unavailable) : undefined);
  const issue = !variant ? "Choose an available material." : variant.inStock === false ? "This material is out of stock. Choose another material."
    : selectionNeedsReview ? "Review the gemstone before saving this ring."
      : !sizeValid ? "Enter a ring size within the published range."
        : !personalizationPackage ? "Choose a personalization package." : estimateError;
  const retryEstimate = estimateError && !planUnpriced ? estimate.refresh : undefined;
  const memory = personalizationPackage && personalizationPackage !== "NONE" ? (includeMemory ? "Included" : "Declined") : undefined;
  const care = includeCarePlan ? retailCarePlanLabel : "None";
  const stockIssue = variant?.inStock === false;
  useLayoutEffect(() => {
    const selection: AccountCartAddSelection | undefined = quoteMatches && quote && personalizationPackage ? {
      templateCode, templateId, variantId, targetSize: size, personalizationPackage,
      memoryEnabled: personalizationPackage !== "NONE" && includeMemory, estimatedPrice: quote.estimatedTotal,
      ...(gemstone && { gemstone: {
        optionId: gemstone.optionId, slotNumber: gemstone.slotNumber, price: gemstone.price,
        certifiedGemstoneId: gemstone.certifiedGemstoneId, priceVersionId: gemstone.priceVersionId,
      } }),
      carePlan: quote.carePlan,
    } : undefined;
    onConfiguration(ringId, { material: materialName, size: targetSize, packageLabel, gemstone: gemstoneName,
      selection, estimating: estimate.loading, issue, estimateError, retryEstimate, sizeValid,
      stockIssue, stoneIssue: selectionNeedsReview, adjustmentNote, memory, care });
  }, [ringId, onConfiguration, materialName, targetSize, packageLabel, gemstoneName, variantId,
    quoteMatches, quote, personalizationPackage, templateCode, templateId, size, includeMemory, gemstone, estimate.loading,
    issue, estimateError, retryEstimate, sizeValid, stockIssue, selectionNeedsReview, adjustmentNote, memory, care]);

  function chooseVariant(id: string) {
    const next = variants.find((item) => item.id === id);
    if (!next || id === variantId) return;
    const hasSize = sizeValid && size >= next.minSize && size <= next.maxSize;
    const keepsStandard = !selectedStandard || catalog.standardStones?.some((stone) =>
      stone.variantId === id && stone.optionId === selectedStandard.optionId && stone.slotNumber === selectedStandard.slotNumber && stone.inStock !== false);
    const keepsCertificate = !certifiedStone || catalog.certifiedOptions?.some((stone) =>
      stone.variantId === id && stone.optionId === certifiedStone.optionId && stone.slotNumber === certifiedStone.slotNumber);
    const reviewStone = !keepsStandard || !keepsCertificate;
    setNeedsStoneReview(reviewStone);
    setAdjustmentNote(hasSize ? "" : `Size changed to ${next.standardSize} for this material.`);
    setVariantId(next.id);
    if (!hasSize) setTargetSize(String(next.standardSize));
    setSlotSelection(keepsCertificate ? certifiedStone?.slotNumber : undefined);
  }

  if (!step || saved) return null;
  if (!variants.length || !packages.length) {
    return <p role="status" className="mx-auto max-w-md py-4 text-center text-shop-muted">
      This piece has no configurations available for online ordering.
    </p>;
  }
  switch (step) {
    case "material":
      return <div role="group" aria-label="Choose material" className="border-t border-ring-primary/15">
        {variants.map((option) => {
          const variantLabel = variants.some((other) => other.id !== option.id && other.materialName === option.materialName)
            ? `Standard size ${option.standardSize}, range ${option.minSize}–${option.maxSize}` : "";
          return <StudioOption key={option.id} selected={option.id === variantId} onSelect={() => chooseVariant(option.id)}>
            <span aria-hidden className="size-7 shrink-0 rounded-full border border-ring-primary/20 bg-(--metal-swatch)"
              style={{ "--metal-swatch": metalPreviewColor(option.materialName) } as React.CSSProperties} />
            <span className="min-w-0 wrap-anywhere">{option.materialName}
              {(variantLabel || option.inStock === false) && <span className="block text-xs font-normal text-shop-muted">
                {[variantLabel, option.inStock === false && "Out of stock"].filter(Boolean).join(" · ")}
              </span>}
            </span>
          </StudioOption>;
        })}
        {(adjustmentNote || selectionNeedsReview) && <p role="status" className="mt-3 text-sm text-shop-muted">
          {[adjustmentNote, selectionNeedsReview && "Review the gemstone for this material."].filter(Boolean).join(" ")}
        </p>}
        {stockIssue && <p role="status" className="mt-2 text-sm text-red-800">{issue}</p>}
      </div>;
    case "size":
      return <PublishedSizePanel value={targetSize} variant={variant} resizeFee={resizeFee} updating={estimate.loading}
        note={adjustmentNote} onChange={(value) => { setTargetSize(value); setAdjustmentNote(""); }} />;
    case "gemstone":
      return <PublishedGemstonePanel templateId={templateId} variantId={variantId}
        pending={gemstoneRequest.loading} unavailable={catalog.standardStones === undefined} retry={gemstoneRequest.refresh}
        standardOptions={supportedStones} standard={standard} certified={certifiedStone}
        certifiedSlots={certifiedSlots} slot={certifiedSlot} needsReview={selectionNeedsReview} quotePrice={gemstone?.price}
        changeMaterial={onChangeMaterial} onSlot={setSlotSelection}
        onStandard={(stone) => {
          setSelectedStandard(stone);
          setCertifiedStone(undefined);
          setNeedsStoneReview(false);
        }}
        onCertified={(stone) => {
          if (stone) setSelectedStandard(undefined);
          setCertifiedStone(stone);
          setNeedsStoneReview(false);
        }} />;
    case "package":
      return <PublishedPersonalizationPanel value={personalizationPackage ? bioByPackage[personalizationPackage] : undefined}
        allowed={packages.map((item) => bioByPackage[item])}
        prices={{ none: "Included", fingerprint: packageFee(fingerprintQuote), soundwave: packageFee(soundWaveQuote) }}
        onPackage={(bio) => {
          const selected = packages.find((item) => bioByPackage[item] === bio);
          if (selected) setPackage(selected);
        }}
        memory={includeMemory} onMemory={setIncludeMemory} care={includeCarePlan} onCare={setIncludeCarePlan}
        planFee={planFee} planLoading={planResult.loading} planUnpriced={planUnpriced}
        retryPlan={planResult.error ? planResult.refresh : undefined} />;
    case "ready":
      return null;
  }
}
