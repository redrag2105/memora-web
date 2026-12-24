"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { PresetSizeWheel } from "./product/preset-size-wheel";
import { PresetMaterialSwatch } from "./product/preset-material-swatch";
import productStyles from "./product/preset-product.module.css";
import { PublishedGemstonePanel, type StudioGemstoneCategory } from "@/components/shop/designer/panels/published-gemstone-panel";
import { PublishedMemoryPanel, PublishedPersonalizationPanel } from "@/components/shop/designer/panels/published-options";
import type { StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { PersonalizationSection } from "./product/personalization-section";
import { useRingEngravingPreview } from "./product/use-signature-demo";
import { engravingKind as publicEngravingKind } from "@/lib/catalog/signature-demo";
import { publishedPreviewScope, type SignatureAtelierController } from "./product/use-signature-atelier";

import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import type { BioOption } from "@/components/shop-3d/ring-studio-config";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { CartDesignSeed, DesignStone } from "@/lib/catalog/cart-design";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { retailCarePlanCode, retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { initialStudioConfiguration, initialStudioStones, restoredStudioStones, studioStoneChoices,
  type StudioConfigurationSnapshot, type StudioDesignStone } from "@/lib/catalog/studio-draft";
import { studioPriceBreakdown, type PriceLine } from "@/lib/catalog/studio-pricing";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import type { EngravingExampleKind } from "@/lib/engraving-examples";
import { formatVND } from "@/lib/formatters";
import { useCatalogEstimateFreshness, useCatalogRequest } from "./use-catalog-request";
import { studioConfigurationIssue, type GemstoneCatalogStatus, type StudioConfigurationIssue, type StudioStep } from "@/lib/catalog/studio-save-readiness";
import { Button } from "@/components/ui/button";
import { presetStoneOption, publishedEngravingChoice, reviewPresetSize, reviewPresetStones } from "@/lib/catalog/configuration-validation";
import { canonicalCatalogEstimate, catalogEstimateMoney, verifyCatalogEstimate } from "@/lib/catalog/configuration-estimate";

const bioByPackage: Record<PublicRingPackage, BioOption> = {
  NONE: "none", FINGERPRINT: "fingerprint", SOUNDWAVE: "soundwave",
};
const unavailable = "The estimate is temporarily unavailable. Please try again.";

export type PublicRingStudioStep = StudioStep;
export type StudioRingProgress = {
  configuration: StudioConfigurationSnapshot;
  material: string;
  size: string;
  packageLabel: string;
  gemstone: string;
  gemstoneSummary: string;
  gemstonePreviews: GemstonePreview[];
  selection?: AccountCartAddSelection;
  previousEstimate?: { amount: number; sameSelection: boolean };
  estimating: boolean;
  sizeValid: boolean;
  sizeUnverified: boolean;
  materialValid: boolean;
  issue?: string;
  configurationIssue?: StudioConfigurationIssue;
  gemstoneCatalog: GemstoneCatalogStatus;
  estimateError?: string;
  retryEstimate?: () => void;
  refreshEstimate: () => void;
  recheckEstimate?: (signal: AbortSignal) => Promise<boolean>;
  stockIssue: boolean;
  stoneIssue: boolean;
  gemstoneOptionsValid?: boolean;
  adjustmentNote: string;
  memory?: string;
  care?: string;
  breakdown?: PriceLine[];
  engraving?: StudioEngravingPreview;
};

export function PublicRingEstimate({ ringId, ring, step, saved, seed, restored, freshness, onConfiguration, onChangeMaterial, onReviewGemstone, onCustomize,
  signatureDemo, demoExitHref, shareSignaturePreview, atelier, keepsake, previewAccountId }: {
  signatureDemo?: boolean;
  demoExitHref?: string;
  shareSignaturePreview?: boolean;
  atelier: SignatureAtelierController;
  keepsake?: StudioKeepsakeContext;
  ringId: string;
  previewAccountId?: string;
  ring: StudioRing;
  step?: PublicRingStudioStep;
  saved: boolean;
  seed?: CartDesignSeed;
  restored?: StudioConfigurationSnapshot;
  freshness?: string;
  onConfiguration: (id: string, progress: StudioRingProgress) => void;
  onChangeMaterial: () => void;
  onReviewGemstone: () => void;
  onCustomize?: (topic: "size" | "stone" | "engraving", customSize?: string) => void;
}) {
  const { templateCode, templateId, variants, packages } = ring;
  const [initial] = useState(() => restored ?? initialStudioConfiguration(ring, seed));
  const [variantId, setVariantId] = useState(initial.variantId);
  const [targetSize, setTargetSize] = useState(initial.size);
  const [personalizationPackage, setPackage] = useState(initial.package);
  const [stones, setStones] = useState<StudioDesignStone[]>(() => restored ? restoredStudioStones(restored.stones) : initialStudioStones(ring, seed));
  const [certificateReviews, setCertificateReviews] = useState(() => initial.review?.certificates ?? []);
  const [stonesUnverified, setStonesUnverified] = useState(Boolean(initial.review?.stonesUnverified));
  const [sizeUnverified, setSizeUnverified] = useState(Boolean(ring.initialReview?.sizeUnverified && !restored?.size && !seed));
  const [browsingSlot, setBrowsingSlot] = useState(stones[0]?.slotNumber);
  const [browsingCategory, setBrowsingCategory] = useState<StudioGemstoneCategory>(stones[0]?.kind ?? "standard");
  const [adjustmentNote, setAdjustmentNote] = useState("");
  const includeCarePlan = initial.includeCare;
  const [includeMemory, setIncludeMemory] = useState(initial.includeMemory);
  const [engravingCodes, setEngravingCodes] = useState<Partial<Record<EngravingExampleKind, string>>>(initial.styles);
  const engravingKind = publicEngravingKind(personalizationPackage);
  const storedStyle = engravingKind ? engravingCodes[engravingKind] : undefined;
  const signature = useRingEngravingPreview(templateId, packages, Boolean(signatureDemo), engravingKind, signatureDemo ? undefined : storedStyle,
    undefined, signatureDemo || shareSignaturePreview || false);
  const engraving = signature.sample.preview;
  const variant = variants.find(({ id }) => id === variantId);
  const size = studioSizeNumber(targetSize);
  const sizeValid = !sizeUnverified && !reviewPresetSize(targetSize, variant);
  const gemstoneRequest = useCatalogRequest(ring.standardStones === undefined
    ? `/api/catalog/studio?ring=${templateId}&part=gemstones` : undefined, undefined, 0, 10_000);
  const retryRing = useMemo(() => studioRingSchema.safeParse(gemstoneRequest.data).data, [gemstoneRequest.data]);
  const catalog = retryRing?.templateId === templateId && retryRing.templateCode === templateCode &&
    retryRing.standardStones !== undefined ? retryRing : ring;
  const gemstoneCatalog = catalog.standardStones !== undefined ? "ready" : gemstoneRequest.loading ? "loading" : "unavailable";
  const positions = useMemo(() => studioGemstonePositions(catalog, variantId), [catalog, variantId]);
  const choices = useMemo(() => studioStoneChoices(stones), [stones]);
  const stoneReview = useMemo(() => reviewPresetStones(gemstoneCatalog === "ready", positions, choices, certificateReviews),
    [gemstoneCatalog, positions, choices, certificateReviews]);
  const selected = useMemo(() => stones.map((stone, index) => {
    const option = presetStoneOption(positions, choices[index]);
    const knownOption = (stone.kind === "standard" ? catalog.standardStones : catalog.certifiedOptions)
      ?.find(({ optionId, slotNumber }) => optionId === stone.optionId && slotNumber === stone.slotNumber);
    return { stone, option, name: option?.name ?? knownOption?.name ?? (stone.kind === "certified" ? "Certified gemstone" : "Standard gemstone"),
      valid: stoneReview.effective.includes(choices[index]) };
  }), [stones, positions, catalog, choices, stoneReview.effective]);
  const position = positions.find(({ slotNumber }) => slotNumber === browsingSlot) ??
    positions.find(({ slotNumber }) => slotNumber === stones[0]?.slotNumber) ?? positions[0];
  const selectedAtPosition = selected.find(({ stone }) => stone.slotNumber === position?.slotNumber)?.stone;
  const selectionNeedsReview = stonesUnverified || gemstoneCatalog === "ready" && selected.some(({ valid }) => !valid);
  const missingRequired = stoneReview.issues.some(({ kind }) => kind === "incomplete");
  const materialName = variant?.materialName ?? "";
  const availablePackage = publishedEngravingChoice(packages, personalizationPackage);
  const memoryIncluded = includeMemory && (availablePackage === "FINGERPRINT" || availablePackage === "SOUNDWAVE");
  const packageLabel = personalizationPackage ? `${publicRingPackageNames[personalizationPackage]}${availablePackage ? "" : " · Needs review"}` : "Choose a package";
  const gemstoneSummary = selected.length > 1 ? `${selected.length} gemstones` : selected[0]?.name ?? "No gemstone";
  const gemstoneName = selected.map(({ name, stone }) =>
    `Position ${stone.slotNumber} · ${name}${stone.kind === "certified" ? ` · ${[stone.provider, stone.certificate].filter(Boolean).join(" ")}` : ""}`)
    .join(" / ") || "No gemstone";
  const gemstonePreviews = useMemo<GemstonePreview[]>(() => selected.flatMap(({ valid, name, stone, option }) => valid ? [{
    name, slotNumber: stone.slotNumber, shape: option?.shape, color: option?.color,
    dimensionLengthMm: option?.dimensionLengthMm, dimensionWidthMm: option?.dimensionWidthMm,
  }] : []), [selected]);
  const configuration = useMemo(() => ({
    variantId, size: targetSize, package: personalizationPackage, stones: choices,
    includeMemory: memoryIncluded, includeCare: includeCarePlan, styles: engravingCodes,
    ...((certificateReviews.length || stonesUnverified) && { review: { version: 1 as const, certificates: certificateReviews,
      stonesUnverified: stonesUnverified ? true as const : undefined } }),
  }), [variantId, targetSize, personalizationPackage, choices, memoryIncluded, includeCarePlan, engravingCodes, certificateReviews, stonesUnverified]);
  const request = useMemo(() => personalizationPackage && canonicalCatalogEstimate({
    templateCode, templateId, variantId, targetSize: size, personalizationPackage,
    ...(choices.length && { gemstones: choices }),
    ...(includeCarePlan && { maintenancePlan: retailCarePlanCode }),
  }), [templateCode, templateId, variantId, size, personalizationPackage, choices, includeCarePlan]);
  const packageAvailable = Boolean(availablePackage);
  const materialStatus = !variant ? "missing" : variant.inStock === false ? "out-of-stock" : "ready";
  const configurationIssue = studioConfigurationIssue({
    material: materialStatus,
    gemstones: gemstoneCatalog, incompatible: selectionNeedsReview, missingRequired, validSize: sizeValid, validPackage: packageAvailable,
  });
  const canEstimate = !signatureDemo && !configurationIssue && !saved;
  const estimate = useCatalogRequest(canEstimate && request ? "/api/catalog/estimate" : undefined, JSON.stringify(request), 250, 30_000, freshness, true);
  const revalidateEstimate = estimate.revalidate;
  const estimateFresh = useCatalogEstimateFreshness(estimate.expiresAt);
  // Quote package fees against a stable configuration.
  const hasRequiredSlots = Boolean(catalog.requiredSlots?.length);
  const referenceVariant = hasRequiredSlots ? variant : variants.find(({ inStock }) => inStock !== false);
  const priceReference = { templateCode, templateId, variantId: referenceVariant?.id, targetSize: referenceVariant?.standardSize,
    ...(hasRequiredSlots && { gemstones: choices }) };
  const priceEndpoint = !signatureDemo && !saved && step && step !== "ready" && referenceVariant && gemstoneCatalog === "ready" &&
    (!hasRequiredSlots || (!missingRequired && !selectionNeedsReview)) ? "/api/catalog/estimate" : undefined;
  const verified = useMemo(() => verifyCatalogEstimate(estimate.data, request), [estimate.data, request]);
  const quote = verified?.quote;
  const selectedPlanUnpriced = includeCarePlan && (estimate.data as { code?: string } | undefined)?.code === "plan-unpriced";
  const fingerprintQuote = useCatalogRequest(packages.includes("FINGERPRINT") ? priceEndpoint : undefined,
    JSON.stringify({ ...priceReference, personalizationPackage: "FINGERPRINT" }));
  const soundWaveQuote = useCatalogRequest(packages.includes("SOUNDWAVE") ? priceEndpoint : undefined,
    JSON.stringify({ ...priceReference, personalizationPackage: "SOUNDWAVE" }));
  const quotedStones = useMemo(() => verified?.priced ?? [], [verified]);
  const quoteMatches = Boolean(estimateFresh && canEstimate && !estimate.loading && quote &&
    stones.every((stone) => stone.kind !== "certified" || stone.price === undefined ||
      quotedStones.some((quoted) => quoted.slotNumber === stone.slotNumber && quoted.price === stone.price)));
  const requestKey = request ? JSON.stringify(request) : undefined;
  const [lastEstimate, setLastEstimate] = useState<{ key: string; amount: number }>();
  if (quoteMatches && quote && requestKey && (lastEstimate?.key !== requestKey || lastEstimate.amount !== quote.estimatedTotal)) {
    setLastEstimate({ key: requestKey, amount: quote.estimatedTotal });
  }
  const previousEstimate = useMemo(() => !quoteMatches && lastEstimate
    ? { amount: lastEstimate.amount, sameSelection: requestKey === lastEstimate.key } : undefined, [quoteMatches, lastEstimate, requestKey]);
  function packagePrice(result: typeof fingerprintQuote, kind: PublicRingPackage) {
    const currentFee = quoteMatches && personalizationPackage === kind ? quote?.breakdown.personalizationFee : undefined;
    const fee = currentFee ?? verifyCatalogEstimate(result.data,
      { personalizationPackage: kind, gemstones: priceReference.gemstones })?.quote.breakdown.personalizationFee;
    return {
      text: fee === undefined ? (result.loading ? "Loading price…" : "Price unavailable") : fee > 0 ? `+${formatVND(fee)}` : "Included",
      retry: fee === undefined && !result.loading && (result.error || result.data !== undefined) ? result.refresh : undefined,
    };
  }
  const fingerprintPrice = packagePrice(fingerprintQuote, "FINGERPRINT");
  const soundWavePrice = packagePrice(soundWaveQuote, "SOUNDWAVE");
  const estimateError = estimate.error ?? (estimate.data !== undefined && !quoteMatches ? (selectedPlanUnpriced
    ? "The saved care benefit could not be repriced. Review this item in your bag."
    : quote && !estimateFresh ? "Check the current estimate again before continuing." : unavailable) : undefined);
  const issue = configurationIssue?.message ?? estimateError;
  const retryEstimate = estimateError && !selectedPlanUnpriced ? estimate.refresh : undefined;
  const memory = availablePackage && availablePackage !== "NONE" ? (memoryIncluded ? "Included" : "Declined") : undefined;
  const care = includeCarePlan ? retailCarePlanLabel : "None";
  const stockIssue = variant?.inStock === false;
  useLayoutEffect(() => {
    const selection: AccountCartAddSelection | undefined = quoteMatches && quote && personalizationPackage ? {
      templateCode, templateId, variantId, targetSize: size, personalizationPackage,
      memoryEnabled: memoryIncluded, estimatedPrice: quote.estimatedTotal,
      ...(quotedStones.length && { gemstones: quotedStones.map(({ name, ...stone }) => { void name; return stone; }) }),
      carePlan: quote.carePlan,
    } : undefined;
    const recheckEstimate = selection && verified ? async (signal: AbortSignal) => {
      const updated = await revalidateEstimate(signal);
      const checked = verifyCatalogEstimate(updated.payload, request);
      if (!checked || updated.expires <= Date.now()) throw new Error("The current estimate could not be verified. Try again.");
      return catalogEstimateMoney(checked) === catalogEstimateMoney(verified);
    } : undefined;
    onConfiguration(ringId, { configuration, material: materialName, size: targetSize, packageLabel, gemstone: gemstoneName, gemstoneSummary, gemstonePreviews,
      selection, previousEstimate, estimating: estimate.loading, issue, configurationIssue, gemstoneCatalog,
      estimateError, retryEstimate, refreshEstimate: estimate.refresh, recheckEstimate, sizeValid, sizeUnverified, materialValid: materialStatus === "ready",
      stockIssue, stoneIssue: selectionNeedsReview, gemstoneOptionsValid: gemstoneCatalog === "ready" && !missingRequired && !selectionNeedsReview,
      adjustmentNote, memory, care, engraving,
      breakdown: selection && quote ? studioPriceBreakdown(quote, packageLabel, memory) : undefined });
  }, [ringId, onConfiguration, materialName, targetSize, packageLabel, gemstoneName, gemstoneSummary, gemstonePreviews, variantId,
    quoteMatches, quote, previousEstimate, personalizationPackage, templateCode, templateId, size, memoryIncluded, quotedStones, estimate.loading,
    issue, configurationIssue, gemstoneCatalog, estimateError, retryEstimate, estimate.refresh, revalidateEstimate, request, verified, sizeValid, sizeUnverified, materialStatus,
    stockIssue, selectionNeedsReview, missingRequired, adjustmentNote, memory, care, engraving, configuration]);

  function chooseVariant(id: string) {
    const next = variants.find((item) => item.id === id);
    if (!next || next.inStock === false || id === variantId) return;
    const hasSize = isStudioSize(targetSize, next);
    setAdjustmentNote(hasSize ? "" : targetSize
      ? `Size ${targetSize} is unavailable in this metal. Choose a replacement size.` : adjustmentNote);
    setVariantId(next.id);
    setCertificateReviews(stones.filter(({ kind }) => kind === "certified").map(({ slotNumber }) => slotNumber));
  }

  function chooseStone(choice: DesignStone) {
    if (choice.kind === "certified" && stones.some((stone) =>
      stone.slotNumber !== choice.slotNumber && stone.kind === "certified" && stone.id.toLowerCase() === choice.id.toLowerCase())) return;
    setCertificateReviews((current) => current.filter((slot) => slot !== choice.slotNumber));
    setStonesUnverified(false);
    setStones((current) => {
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
  function field(tool: Exclude<PublicRingStudioStep, "ready">) {
    switch (tool) {
    case "material":
      return <div>
        <div role="group" aria-label="Choose material" className={productStyles.swatches}>
          {variants.map((option) => {
            const multiple = variants.some((other) => other.id !== option.id && other.materialName === option.materialName);
            return <button key={option.id} type="button" aria-pressed={option.id === variantId} disabled={option.inStock === false}
              onClick={() => chooseVariant(option.id)}>
              <PresetMaterialSwatch name={option.materialName} code={option.materialCode} />
              <span>{option.materialName}
                {multiple && <small className="block">Sizes {option.minSize}–{option.maxSize} · Standard {option.standardSize}</small>}
                {option.inStock === false && <small className="block">Out of stock</small>}
              </span>
            </button>;
          })}
        </div>
        {adjustmentNote && <p role="status" className="mt-3 text-sm text-shop-muted">{adjustmentNote}</p>}
        {configurationIssue?.step === "gemstone" && <div className="mt-3 space-y-1 border-t border-ring-primary/15 pt-3">
          <p role="status" className="text-sm text-shop-muted">{configurationIssue.message}</p>
          <Button type="button" variant="customer-tertiary" size="customer" className="px-2" onClick={onReviewGemstone}>Review gemstone</Button>
        </div>}
        {stockIssue && <p role="status" className="mt-2 text-sm text-red-800">{issue}</p>}
      </div>;
    case "size":
      return variant ? <PresetSizeWheel id="studio-field-size" value={targetSize} variant={variant} variants={[variant]}
        issue={sizeUnverified ? "Choose your ring size again to continue." : adjustmentNote || undefined} resizeFee={quoteMatches ? quote?.breakdown.resizeFee : undefined}
        onChoose={(value) => { setTargetSize(value); setAdjustmentNote(""); setSizeUnverified(false); }} onOutsideRange={onCustomize && ((size) => onCustomize("size", size))} />
        : <p className="text-sm text-shop-muted">Choose a material to see its available sizes.</p>;
    case "gemstone":
      return <>{stonesUnverified && <p className="mb-2 text-sm text-shop-muted" role="status">
        Some saved gemstones could not be read. <button type="button" className="min-h-11 underline"
          onClick={() => setStonesUnverified(false)}>Remove unreadable selections</button>
      </p>}<PublishedGemstonePanel templateId={templateId} variantId={variantId}
        hasSettings={Boolean(catalog.standardStones?.length || catalog.certifiedSlots.length || catalog.requiredSlots?.length)}
        pending={gemstoneCatalog === "loading"} unavailable={gemstoneCatalog !== "ready"} retry={gemstoneRequest.refresh}
        positions={positions} position={position} category={browsingCategory}
        selected={selected} selectedAtPosition={selectedAtPosition} needsReview={selectionNeedsReview}
        quotePrice={quoteMatches ? quotedStones.find(({ slotNumber }) => slotNumber === position?.slotNumber)?.price : undefined}
        changeMaterial={onChangeMaterial} onSlot={setBrowsingSlot} onCategory={setBrowsingCategory}
        onRemove={(slot) => {
          setStones((current) => current.filter(({ slotNumber }) => slotNumber !== slot));
          setCertificateReviews((current) => current.filter((value) => value !== slot));
        }}
        onStandard={(option) => chooseStone({ kind: "standard", optionId: option.optionId, slotNumber: option.slotNumber })}
        onCertified={(stone) => chooseStone({ kind: "certified", ...stone })} /></>;
    case "package":
      if (signatureDemo) return <PersonalizationSection ringId={templateId} exitHref={demoExitHref} heading={false} atelier={atelier}
        supported={packages} />;
      return <PublishedPersonalizationPanel value={availablePackage ? bioByPackage[availablePackage] : undefined}
        allowed={packages.map((item) => bioByPackage[item])}
        prices={{ none: "Included", fingerprint: fingerprintPrice.text, soundwave: soundWavePrice.text }}
        retryPrices={fingerprintPrice.retry || soundWavePrice.retry ? () => {
          fingerprintPrice.retry?.();
          soundWavePrice.retry?.();
        } : undefined}
        engraving={previewAccountId && engravingKind && personalizationPackage && personalizationPackage !== "NONE" ? {
          label: atelier.publishedChoice(ringId, personalizationPackage)?.prepared ? "Edit" : "Set up",
          run: (trigger) => atelier.openPublished(ringId, personalizationPackage, signature.sample.code, trigger,
            (code) => {
              signature.select(code);
              setEngravingCodes((current) => ({ ...current, [engravingKind]: code }));
            }, shareSignaturePreview ? publishedPreviewScope(previewAccountId, templateId, variantId) : undefined),
        } : undefined}
        onPackage={(bio) => {
          const selected = packages.find((item) => bioByPackage[item] === bio);
          if (selected) {
            setPackage(selected);
            if (selected === "NONE") setIncludeMemory(false);
          }
        }}
        legacyCare={includeCarePlan ? retailCarePlanLabel : undefined} />;
    }
  }
  if (step === "ready") return null;

  return <div className={`${productStyles.controlTokens} divide-y divide-ring-primary/12`}>
    {([
      ["material", "Material", materialName],
      ["size", "Ring size", undefined],
      ["gemstone", "Gemstone", positions.length === 1 ? selected.find(({ stone, valid }) =>
        valid && stone.kind === "standard" && stone.slotNumber === position?.slotNumber)?.name : undefined],
      ["package", "Personalization", undefined],
    ] as const).map(([tool, title, summary]) => <section key={tool} className="scroll-mt-4 py-4 first:pt-0 sm:py-5" aria-label={title}>
      {tool !== "size" && <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`studio-field-${tool}`} tabIndex={-1} className="text-base font-bold">{title}</h3>
        {summary && <span className="text-xs text-shop-muted">{summary}</span>}
      </div>}
      {field(tool)}
      {tool === "package" && !signatureDemo && packageAvailable && (personalizationPackage === "FINGERPRINT" || personalizationPackage === "SOUNDWAVE") &&
        <PublishedMemoryPanel value={memoryIncluded} onChange={setIncludeMemory} keepsake={keepsake} service={personalizationPackage} />}
      {onCustomize && tool !== "material" && <button type="button" className="min-h-11 text-xs font-semibold underline decoration-ring-primary/35 underline-offset-4"
        onClick={() => onCustomize(tool === "gemstone" ? "stone" : tool === "package" ? "engraving" : "size")}>
        {tool === "gemstone" ? "Explore custom stone placement" : tool === "package" ? "Discuss a bespoke engraving" : "Request a custom size"}
      </button>}
    </section>)}
  </div>;
}
