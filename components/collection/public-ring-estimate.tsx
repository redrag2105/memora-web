"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { StudioOption } from "@/components/shop/designer/editorial/studio-controls";
import { PublishedGemstonePanel, type StudioGemstoneCategory } from "@/components/shop/designer/panels/published-gemstone-panel";
import { PublishedPersonalizationPanel } from "@/components/shop/designer/panels/published-options";
import { PublishedSizePanel } from "@/components/shop/designer/panels/published-size-panel";
import { isStudioSize } from "@/lib/catalog/studio-size";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import type { BioOption } from "@/components/shop-3d/ring-studio-config";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { CartDesignSeed, DesignStone } from "@/lib/catalog/cart-design";
import { gemstoneChoices, sameGemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { retailCarePlanCode, retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { studioEstimateSchema, studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { studioPriceBreakdown, type PriceLine } from "@/lib/catalog/studio-pricing";
import { parseStudioEngravingStyles, studioEngravingStyle, studioSampleResponse, type StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import type { EngravingExampleKind } from "@/lib/engraving-examples";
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
  gemstoneSummary: string;
  gemstonePreviews: GemstonePreview[];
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
  breakdown?: PriceLine[];
  engraving?: StudioEngravingPreview;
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
  const [stones, setStones] = useState<DesignStone[]>(() => seed?.gemstones ??
    (seed?.certified ? [{ kind: "certified", ...seed.certified }] : seed?.standard ? [{ kind: "standard", ...seed.standard }] : []));
  const [browsingSlot, setBrowsingSlot] = useState(stones[0]?.slotNumber);
  const [browsingCategory, setBrowsingCategory] = useState<StudioGemstoneCategory>(stones[0]?.kind ?? "standard");
  const [adjustmentNote, setAdjustmentNote] = useState("");
  const [includeCarePlan, setIncludeCarePlan] = useState(seed?.carePlan ?? false);

  const [includeMemory, setIncludeMemory] = useState(seed?.memoryEnabled ?? true);
  const [engravingCodes, setEngravingCodes] = useState<Partial<Record<EngravingExampleKind, string>>>({});
  const engravingKind = personalizationPackage === "SOUNDWAVE" ? "soundwave" : personalizationPackage === "FINGERPRINT" ? "fingerprint" : undefined;
  const engravingEndpoint = engravingKind ? `/api/engraving-examples/${engravingKind}` : undefined;
  const styles = useCatalogRequest(engravingEndpoint ? `${engravingEndpoint}?view=styles` : undefined);
  const styleSet = useMemo(() => engravingKind ? parseStudioEngravingStyles(engravingKind, styles.data) : undefined, [engravingKind, styles.data]);
  const chosenStyle = studioEngravingStyle(styleSet, engravingKind ? engravingCodes[engravingKind] : undefined);
  const sample = useCatalogRequest(engravingEndpoint && chosenStyle ? `${engravingEndpoint}?sample=${encodeURIComponent(chosenStyle.code)}` : undefined,
    undefined, 0, 15 * 60_000);
  const sampleSvg = studioSampleResponse.safeParse(sample.data).data?.sampleSvg;
  const engraving = useMemo<StudioEngravingPreview | undefined>(() => engravingKind ? (chosenStyle && sampleSvg
    ? { kind: engravingKind, status: "ready", artwork: { ...chosenStyle, kind: engravingKind, sampleSvg } }
    : { kind: engravingKind, status: styles.loading || sample.loading ? "loading" : "unavailable" }) : undefined,
  [engravingKind, chosenStyle, sampleSvg, styles.loading, sample.loading]);
  const variant = variants.find(({ id }) => id === variantId);
  const size = Number(targetSize);
  const sizeValid = isStudioSize(targetSize, variant);
  const gemstoneRequest = useCatalogRequest(ring.standardStones === undefined
    ? `/api/catalog/studio?ring=${templateId}&part=gemstones` : undefined, undefined, 0, 10_000);
  const retryRing = useMemo(() => studioRingSchema.safeParse(gemstoneRequest.data).data, [gemstoneRequest.data]);
  const catalog = retryRing?.templateId === templateId && retryRing.standardStones !== undefined ? retryRing : ring;
  const positions = useMemo(() => studioGemstonePositions(catalog, variantId), [catalog, variantId]);
  const selected = useMemo(() => stones.map((stone) => {
    const slot = positions.find(({ slotNumber }) => slotNumber === stone.slotNumber);
    const option = (stone.kind === "standard" ? slot?.standard : slot?.certified)?.find(({ optionId }) => optionId === stone.optionId);
    return { stone, option, name: option?.name ?? (stone.kind === "certified" ? "Certified gemstone" : "Standard gemstone"),
      valid: Boolean(option && (!("inStock" in option) || option.inStock !== false)) };
  }), [stones, positions]);
  const position = positions.find(({ slotNumber }) => slotNumber === browsingSlot) ??
    positions.find(({ slotNumber }) => slotNumber === stones[0]?.slotNumber) ?? positions[0];
  const selectedAtPosition = selected.find(({ stone }) => stone.slotNumber === position?.slotNumber)?.stone;
  const selectionNeedsReview = selected.some(({ valid }) => !valid);
  const missingRequired = positions.some((slot) => slot.required && !selected.some(
    ({ stone, valid }) => valid && stone.slotNumber === slot.slotNumber,
  ));
  const materialName = variant?.materialName ?? "";
  const packageLabel = personalizationPackage ? publicRingPackageNames[personalizationPackage] : "Choose a package";
  const gemstoneSummary = selected.length > 1 ? `${selected.length} gemstones` : selected[0]?.name ?? "No gemstone";
  const gemstoneName = selected.map(({ name, stone }) =>
    `Position ${stone.slotNumber} · ${name}${stone.kind === "certified" ? ` · ${[stone.provider, stone.certificate].filter(Boolean).join(" ")}` : ""}`)
    .join(" / ") || "No gemstone";
  const gemstonePreviews = useMemo<GemstonePreview[]>(() => selected.flatMap(({ valid, name, stone, option }) => valid ? [{
    name, slotNumber: stone.slotNumber, shape: option?.shape, color: option?.color,
    dimensionLengthMm: option?.dimensionLengthMm, dimensionWidthMm: option?.dimensionWidthMm,
  }] : []), [selected]);
  const choices = stones.map((stone) => ({
    optionId: stone.optionId, slotNumber: stone.slotNumber,
    ...(stone.kind === "certified" && { certifiedGemstoneId: stone.id, priceVersionId: stone.priceVersionId }),
  }));
  const request = {
    templateCode, templateId, variantId, targetSize: size, personalizationPackage,
    ...(choices.length && { gemstones: choices }),
    ...(includeCarePlan && { maintenancePlan: retailCarePlanCode }),
  };
  const canEstimate = sizeValid && variant?.inStock !== false && Boolean(personalizationPackage) && !saved &&
    !selectionNeedsReview && !missingRequired;
  const estimate = useCatalogRequest(canEstimate ? "/api/catalog/estimate" : undefined, JSON.stringify(request), 250);
  // Package and care fees are keyed by code in Commerce. Quote their display prices against a stable configuration.
  const hasRequiredSlots = Boolean(catalog.requiredSlots?.length);
  const referenceVariant = hasRequiredSlots ? variant : variants.find(({ inStock }) => inStock !== false);
  const priceReference = { templateCode, templateId, variantId: referenceVariant?.id, targetSize: referenceVariant?.standardSize,
    ...(hasRequiredSlots && { gemstones: choices }) };
  const priceEndpoint = !saved && step === "package" && referenceVariant &&
    (!hasRequiredSlots || (!missingRequired && !selectionNeedsReview)) ? "/api/catalog/estimate" : undefined;
  const planResult = useCatalogRequest(priceEndpoint && packages.length ? priceEndpoint : undefined,
    JSON.stringify({ ...priceReference, personalizationPackage: packages.includes("NONE") ? "NONE" : packages[0], maintenancePlan: retailCarePlanCode }));
  const quote = useMemo(() => studioEstimateSchema.safeParse(estimate.data).data, [estimate.data]);
  const planUnpriced = (planResult.data as { code?: string } | undefined)?.code === "plan-unpriced";
  const selectedPlanUnpriced = includeCarePlan && (estimate.data as { code?: string } | undefined)?.code === "plan-unpriced";
  const fingerprintQuote = useCatalogRequest(packages.includes("FINGERPRINT") ? priceEndpoint : undefined,
    JSON.stringify({ ...priceReference, personalizationPackage: "FINGERPRINT" }));
  const soundWaveQuote = useCatalogRequest(packages.includes("SOUNDWAVE") ? priceEndpoint : undefined,
    JSON.stringify({ ...priceReference, personalizationPackage: "SOUNDWAVE" }));
  const quotedStones = useMemo(() => quote ? gemstoneChoices(quote) : [], [quote]);
  const quoteMatches = Boolean(canEstimate && !estimate.loading && quote && personalizationPackage &&
    quotedStones.length === choices.length && choices.every((stone) => quotedStones.some((quoted) => sameGemstoneChoice(stone, quoted))) &&
    stones.every((stone) => stone.kind !== "certified" || quotedStones.some((quoted) => quoted.slotNumber === stone.slotNumber && quoted.price === stone.price)) &&
    quote.carePlan?.code === (includeCarePlan ? retailCarePlanCode : undefined) &&
    (personalizationPackage !== "NONE" || quote.breakdown.personalizationFee === 0));
  function packagePrice(result: typeof fingerprintQuote, kind: PublicRingPackage) {
    const currentFee = quoteMatches && personalizationPackage === kind ? quote?.breakdown.personalizationFee : undefined;
    const fee = currentFee ?? studioEstimateSchema.safeParse(result.data).data?.breakdown.personalizationFee;
    return {
      text: fee === undefined ? (result.loading ? "Loading price…" : "Price unavailable") : fee > 0 ? `+${formatVND(fee)}` : "Included",
      retry: fee === undefined && !result.loading && (result.error || result.data !== undefined) ? result.refresh : undefined,
    };
  }
  const fingerprintPrice = packagePrice(fingerprintQuote, "FINGERPRINT");
  const soundWavePrice = packagePrice(soundWaveQuote, "SOUNDWAVE");
  const planFee = (quoteMatches ? quote?.carePlan?.fee : undefined) ?? studioEstimateSchema.safeParse(planResult.data).data?.carePlan?.fee;
  const estimateError = estimate.error ?? (estimate.data !== undefined && !quoteMatches ? (selectedPlanUnpriced
    ? "Remove the care plan to get a current estimate." : unavailable) : undefined);
  const issue = !variant ? "Choose an available material." : variant.inStock === false ? "This material is out of stock. Choose another material."
    : selectionNeedsReview ? "Review the gemstone before saving this ring."
      : missingRequired ? "Choose a gemstone for each required position."
      : !sizeValid ? "Enter a ring size within the published range."
        : !personalizationPackage ? "Choose a personalization package." : estimateError;
  const retryEstimate = estimateError && !selectedPlanUnpriced ? estimate.refresh : undefined;
  const memory = personalizationPackage && personalizationPackage !== "NONE" ? (includeMemory ? "Included" : "Declined") : undefined;
  const care = includeCarePlan ? retailCarePlanLabel : "None";
  const stockIssue = variant?.inStock === false;
  useLayoutEffect(() => {
    const selection: AccountCartAddSelection | undefined = quoteMatches && quote && personalizationPackage ? {
      templateCode, templateId, variantId, targetSize: size, personalizationPackage,
      memoryEnabled: personalizationPackage !== "NONE" && includeMemory, estimatedPrice: quote.estimatedTotal,
      ...(quotedStones.length && { gemstones: quotedStones.map(({ name, ...stone }) => { void name; return stone; }) }),
      carePlan: quote.carePlan,
    } : undefined;
    onConfiguration(ringId, { material: materialName, size: targetSize, packageLabel, gemstone: gemstoneName, gemstoneSummary, gemstonePreviews,
      selection, estimating: estimate.loading, issue, estimateError, retryEstimate, sizeValid,
      stockIssue, stoneIssue: selectionNeedsReview, adjustmentNote, memory, care, engraving,
      breakdown: selection && quote ? studioPriceBreakdown(quote, packageLabel, memory) : undefined });
  }, [ringId, onConfiguration, materialName, targetSize, packageLabel, gemstoneName, gemstoneSummary, gemstonePreviews, variantId,
    quoteMatches, quote, personalizationPackage, templateCode, templateId, size, includeMemory, quotedStones, estimate.loading,
    issue, estimateError, retryEstimate, sizeValid, stockIssue, selectionNeedsReview, adjustmentNote, memory, care, engraving]);

  function chooseVariant(id: string) {
    const next = variants.find((item) => item.id === id);
    if (!next || id === variantId) return;
    const hasSize = sizeValid && size >= next.minSize && size <= next.maxSize;
    setAdjustmentNote(hasSize ? "" : `Size changed to ${next.standardSize} for this material.`);
    setVariantId(next.id);
    if (!hasSize) setTargetSize(String(next.standardSize));
  }

  function chooseStone(choice: DesignStone) {
    setStones((current) => {
      if (choice.kind === "certified" && current.some((stone) =>
        stone.slotNumber !== choice.slotNumber && stone.kind === "certified" && stone.id === choice.id)) return current;
      return [...current.filter(({ slotNumber }) => slotNumber !== choice.slotNumber), choice]
        .sort((a, b) => a.slotNumber - b.slotNumber);
    });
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
      return <PublishedSizePanel value={targetSize} variant={variant} resizeFee={quoteMatches ? quote?.breakdown.resizeFee : undefined} updating={estimate.loading}
        note={adjustmentNote} onChange={(value) => { setTargetSize(value); setAdjustmentNote(""); }} />;
    case "gemstone":
      return <PublishedGemstonePanel templateId={templateId} variantId={variantId}
        pending={gemstoneRequest.loading} unavailable={catalog.standardStones === undefined} retry={gemstoneRequest.refresh}
        positions={positions} position={position} category={browsingCategory}
        selected={selected} selectedAtPosition={selectedAtPosition} needsReview={selectionNeedsReview}
        quotePrice={quoteMatches ? quotedStones.find(({ slotNumber }) => slotNumber === position?.slotNumber)?.price : undefined}
        changeMaterial={onChangeMaterial} onSlot={setBrowsingSlot} onCategory={setBrowsingCategory}
        onRemove={(slot) => setStones((current) => current.filter(({ slotNumber }) => slotNumber !== slot))}
        onStandard={(option) => chooseStone({ kind: "standard", optionId: option.optionId, slotNumber: option.slotNumber })}
        onCertified={(stone) => chooseStone({ kind: "certified", ...stone })} />;
    case "package":
      return <PublishedPersonalizationPanel value={personalizationPackage ? bioByPackage[personalizationPackage] : undefined}
        allowed={packages.map((item) => bioByPackage[item])}
        prices={{ none: "Included", fingerprint: fingerprintPrice.text, soundwave: soundWavePrice.text }}
        retryPrices={fingerprintPrice.retry || soundWavePrice.retry ? () => {
          fingerprintPrice.retry?.();
          soundWavePrice.retry?.();
        } : undefined}
        engraving={engraving && engravingKind ? {
          preview: engraving, styles: styleSet?.options, selected: chosenStyle?.code,
          select: (code) => setEngravingCodes((current) => ({ ...current, [engravingKind]: code })),
          retry: chosenStyle ? sample.refresh : styles.refresh,
        } : undefined}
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
