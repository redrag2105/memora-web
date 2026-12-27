"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PresetSizeWheel } from "./product/preset-size-wheel";
import { PresetMaterialSwatch } from "./product/preset-material-swatch";
import { AtelierMaterialChoices } from "@/components/shop/designer/artisan-options";
import { OriginalRingSize } from "@/components/shop/designer/original-ring-size";
import type { ConfigurationCommit, PendingSurfaceEdit } from "@/components/shop/designer/editorial/studio-pending-edit";
import { StudioActionButton, StudioActionRow } from "@/components/shop/designer/editorial/studio-action-row";
import { StoneSwatchArtwork, stoneLabel } from "./product/gemstone-swatch";
import productStyles from "./product/preset-product.module.css";
import { PublishedGemstonePanel, type StudioGemstoneCategory } from "@/components/shop/designer/panels/published-gemstone-panel";
import { PublishedMemoryPanel, PublishedPersonalizationPanel } from "@/components/shop/designer/panels/published-options";
import { isDigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import type { StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { PersonalizationSection } from "./product/personalization-section";
import { useRingEngravingPreview } from "./product/use-signature-demo";
import { engravingKind as publicEngravingKind, newDemoChoice, type DemoChoice } from "@/lib/catalog/signature-demo";
import { publishedPreviewScope, type SignatureAtelierController } from "./product/use-signature-atelier";

import { isStudioSize, studioSizeNumber, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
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
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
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
  memoryDraftStatus?: string;
  engravingSetup?: string;
  care?: string;
  breakdown?: PriceLine[];
  engraving?: StudioEngravingPreview;
};

export function PublicRingEstimate({ ringId, ring, step, saved, seed, restored, freshness, onConfiguration, onChangeMaterial, onReviewGemstone,
  signatureDemo, demoExitHref, shareSignaturePreview, atelier, keepsake, previewAccountId, lockedPreset,
  onGemstoneDraft, gemstoneDraftResults, registerPending, onSizeContinue }: {
  onGemstoneDraft?: (id: string, preview?: readonly GemstonePreview[]) => void;
  registerPending?: (edit: PendingSurfaceEdit | undefined, scope: string) => void;
  gemstoneDraftResults?: { preview: readonly GemstonePreview[]; results: readonly GemstonePreviewResult[] };
  lockedPreset?: boolean;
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
  onSizeContinue?: () => void;
}) {
  const onGemstonePending = useCallback((edit?: PendingSurfaceEdit) =>
    registerPending?.(edit, `${ringId}:gemstone`), [registerPending, ringId]);
  const onSizePending = useCallback((edit?: PendingSurfaceEdit) =>
    registerPending?.(edit, `${ringId}:size`), [registerPending, ringId]);
  const { templateCode, templateId, variants, packages } = ring;
  const [initial] = useState(() => restored ?? initialStudioConfiguration(
    lockedPreset ? { ...ring, defaultVariantId: ring.defaultVariantId ?? null, defaultSize: ring.defaultSize ?? null } : ring, seed));
  const [variantId, setVariantId] = useState(initial.variantId);
  const [targetSize, setTargetSize] = useState(initial.size);
  const [textEngraving, setTextEngraving] = useState(initial.textEngraving);
  const [signaturePreferences, setSignaturePreferences] = useState(initial.signaturePreferences);
  const [personalizationPackage, setPackage] = useState(initial.package);
  const [stones, setStones] = useState<StudioDesignStone[]>(() => restored ? restoredStudioStones(restored.stones) : initialStudioStones(ring, seed));
  const [removeEngraving, setRemoveEngraving] = useState<PublicRingPackage>();
  const [removeUnavailableStone, setRemoveUnavailableStone] = useState<number>();
  const [memoryDraftStatus, setMemoryDraftStatus] = useState<string>();
  const engravingControl = useRef<HTMLInputElement>(null);
  const [stoneEdit, setStoneEdit] = useState<{ slot: number; choice?: StudioDesignStone; refreshedCertificate?: boolean }>();
  const [certificateReviews, setCertificateReviews] = useState(() => initial.review?.certificates ?? []);
  const [stonesUnverified, setStonesUnverified] = useState(Boolean(initial.review?.stonesUnverified));
  const [sizeUnverified, setSizeUnverified] = useState(Boolean(initial.review?.sizeUnverified || ring.initialReview?.sizeUnverified && !restored?.size && !seed));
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
  const catalogSizes = useMemo(() => variant ? [...new Set([...studioSizeShortcuts(variant),
    ...(isStudioSize(targetSize, variant) ? [studioSizeNumber(targetSize)] : [])])].sort((a, b) => a - b).map(String) : [], [variant, targetSize]);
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
  const memoryIncluded = includeMemory && isDigitalSignatureService(availablePackage);
  const previewScope = lockedPreset ? JSON.stringify([previewAccountId, ringId, templateId, variantId]) : ringId;
  const currentPreview = isDigitalSignatureService(availablePackage) && previewAccountId
    ? atelier.publishedChoice(previewScope, availablePackage) : undefined;
  const hasServicePreference = availablePackage === "FINGERPRINT" ? Boolean(signaturePreferences?.fingerprint)
    : availablePackage === "SOUNDWAVE" && signaturePreferences?.soundwave === "after-deposit";
  const engravingSetup = isDigitalSignatureService(availablePackage)
    ? availablePackage === "FINGERPRINT" ? hasServicePreference ? "Preference saved · In-store capture after first deposit" : "In-store capture after first deposit"
      : currentPreview?.service === "SOUNDWAVE" && currentPreview.method === "now" && currentPreview.recording
        ? "Audio preview saved in this tab" : hasServicePreference ? "Preference saved · Audio after first deposit" : "Audio after first deposit"
    : undefined;
  const packageLabel = personalizationPackage ? `${publicRingPackageNames[personalizationPackage]}${availablePackage ? "" : " · Needs review"}` : "Choose a package";
  const gemstoneSummary = selected.length > 1 ? `${selected.length} gemstones` : selected[0]?.name ?? "No gemstone";
  const gemstoneName = selected.map(({ name, stone }) =>
    `Position ${stone.slotNumber} · ${name}${stone.kind === "certified" ? ` · ${[stone.provider, stone.certificate].filter(Boolean).join(" ")}` : ""}`)
    .join(" / ") || "No gemstone";
  const gemstonePreviews = useMemo<GemstonePreview[]>(() => selected.flatMap(({ valid, name, stone, option }) => valid ? [{
    name, slotNumber: stone.slotNumber, shape: option?.shape, color: option?.color,
    dimensionLengthMm: option?.dimensionLengthMm, dimensionWidthMm: option?.dimensionWidthMm,
  }] : []), [selected]);
  const draftChoices = stoneEdit && studioStoneChoices([...stones.filter(({ slotNumber }) => slotNumber !== stoneEdit.slot),
    ...(stoneEdit.choice ? [stoneEdit.choice] : [])]);
  const draftReview = draftChoices && reviewPresetStones(gemstoneCatalog === "ready", positions, draftChoices,
    stoneEdit?.refreshedCertificate ? certificateReviews.filter((slot) => slot !== stoneEdit.slot) : certificateReviews);
  const draftOption = stoneEdit?.choice && draftReview?.effective.find(({ slotNumber }) => slotNumber === stoneEdit.slot);
  const draftAppearance = draftOption && presetStoneOption(positions, draftOption);
  const activeDraft = lockedPreset && step === "gemstone" && Boolean(stoneEdit);
  const editedSlot = stoneEdit?.slot;
  const editingPreview = useMemo(() => activeDraft ? [
    ...gemstonePreviews.filter(({ slotNumber }) => slotNumber !== editedSlot),
    ...(draftAppearance && editedSlot !== undefined ? [{
      slotNumber: editedSlot, name: draftAppearance.name ?? "Selected gemstone", shape: draftAppearance.shape, color: draftAppearance.color,
      dimensionLengthMm: draftAppearance.dimensionLengthMm, dimensionWidthMm: draftAppearance.dimensionWidthMm,
    }] : []),
  ] : undefined, [activeDraft, draftAppearance, editedSlot, gemstonePreviews]);
  useLayoutEffect(() => {
    if (step === undefined) return;
    onGemstoneDraft?.(ringId, editingPreview);
    return () => onGemstoneDraft?.(ringId);
  }, [editingPreview, onGemstoneDraft, ringId, step]);
  const modelPreviewResult = gemstoneDraftResults?.preview === editingPreview
    ? gemstoneDraftResults?.results.find(({ slotNumber }) => slotNumber === editedSlot) : undefined;
  const configuration = useMemo(() => ({
    variantId, size: targetSize, package: personalizationPackage, stones: choices,
    includeMemory: memoryIncluded, includeCare: includeCarePlan, styles: engravingCodes, textEngraving, signaturePreferences,
    ...((certificateReviews.length || stonesUnverified || sizeUnverified) && { review: { version: 1 as const, certificates: certificateReviews,
      stonesUnverified: stonesUnverified ? true as const : undefined, sizeUnverified: sizeUnverified ? true as const : undefined } }),
  }), [variantId, targetSize, personalizationPackage, choices, memoryIncluded, includeCarePlan, engravingCodes,
    certificateReviews, stonesUnverified, sizeUnverified, textEngraving, signaturePreferences]);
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
  const priceEndpoint = !signatureDemo && !saved && step === "package" && referenceVariant && gemstoneCatalog === "ready" &&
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
  const memory = isDigitalSignatureService(availablePackage) ? (memoryIncluded ? "Included" : "Declined") : undefined;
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
      adjustmentNote, memory, memoryDraftStatus: memoryIncluded ? memoryDraftStatus : undefined, engravingSetup, care, engraving,
      breakdown: selection && quote ? studioPriceBreakdown(quote, packageLabel, memory) : undefined });
  }, [ringId, onConfiguration, materialName, targetSize, packageLabel, gemstoneName, gemstoneSummary, gemstonePreviews, variantId,
    quoteMatches, quote, previousEstimate, personalizationPackage, templateCode, templateId, size, memoryIncluded, quotedStones, estimate.loading,
    issue, configurationIssue, gemstoneCatalog, estimateError, retryEstimate, estimate.refresh, revalidateEstimate, request, verified, sizeValid, sizeUnverified, materialStatus,
    stockIssue, selectionNeedsReview, missingRequired, adjustmentNote, memory, memoryDraftStatus, engravingSetup, care, engraving, configuration]);

  function chooseVariant(id: string) {
    const next = variants.find((item) => item.id === id);
    if (!next || next.inStock === false || id === variantId) return;
    const hasSize = isStudioSize(targetSize, next);
    setAdjustmentNote(hasSize ? "" : targetSize
      ? `Size ${targetSize} is unavailable in this metal. Choose a replacement size.` : adjustmentNote);
    setVariantId(next.id);
    setCertificateReviews(stones.filter(({ kind }) => kind === "certified").map(({ slotNumber }) => slotNumber));
  }

  function savedSignatureChoice(service: "FINGERPRINT" | "SOUNDWAVE"): DemoChoice | undefined {
    const choice = newDemoChoice(service);
    if (choice.service === "FINGERPRINT" && signaturePreferences?.fingerprint) {
      return { ...choice, prepared: true, fingerprintPreference: signaturePreferences.fingerprint };
    }
    if (choice.service === "SOUNDWAVE" && signaturePreferences?.soundwave) return { ...choice, prepared: true };
  }

  function keepSignaturePreference(choice: DemoChoice) {
    if (choice.service === "FINGERPRINT") {
      setSignaturePreferences((previous) => ({ ...previous, fingerprint: choice.fingerprintPreference ?? {} }));
    } else if (choice.service === "SOUNDWAVE") {
      setSignaturePreferences((previous) => ({ ...previous, soundwave: choice.method === "later" ? "after-deposit" : undefined }));
    }
  }

  function chooseStone(choice: DesignStone) {
    if (choice.kind === "certified" && stones.some((stone) =>
      stone.slotNumber !== choice.slotNumber && stone.kind === "certified" && stone.id.toLowerCase() === choice.id.toLowerCase())) return;
    if (lockedPreset) {
      setStoneEdit((current) => current?.slot === choice.slotNumber
        ? { ...current, choice, refreshedCertificate: choice.kind === "certified" }
        : current);
      return;
    }
    commitStone(choice.slotNumber, choice);
  }

  function commitStone(slot: number, choice?: StudioDesignStone) {
    setCertificateReviews((current) => current.filter((item) => item !== slot));
    setStones((current) => {
      return [...current.filter(({ slotNumber }) => slotNumber !== slot), ...(choice ? [choice] : [])]
        .sort((a, b) => a.slotNumber - b.slotNumber);
    });
  }

  const editingPosition = positions.find(({ slotNumber }) => slotNumber === editedSlot);
  const draftValid = Boolean(stoneEdit && editingPosition && materialStatus === "ready" && gemstoneCatalog === "ready" &&
    draftReview && !draftReview.issues.some(({ slotNumber }) => slotNumber === undefined || slotNumber === editedSlot) &&
    (stoneEdit.choice ? draftAppearance && modelPreviewResult && modelPreviewResult.status !== "unavailable" : !editingPosition.required));
  const gemstoneReason = !editingPosition ? "This setting is no longer available."
    : !stoneEdit?.choice ? "Choose a gemstone for this required setting."
      : !draftAppearance ? "This gemstone is incompatible or unavailable for this setting."
        : !modelPreviewResult ? "Wait for the selected gemstone to finish loading in 3D."
          : "The gemstone couldn’t be verified in the 3D setting. Choose another stone.";

  function applyStoneEdit(): ConfigurationCommit {
    if (!stoneEdit || !draftValid) return "rejected";
    commitStone(stoneEdit.slot, stoneEdit.choice);
    setStoneEdit(undefined);
    onGemstonePending?.();
    return "committed";
  }

  useLayoutEffect(() => {
    if (!activeDraft || !stoneEdit || saved) return;
    const confirmed = choices.find(({ slotNumber }) => slotNumber === stoneEdit.slot);
    const proposed = draftChoices && draftChoices.find(({ slotNumber }) => slotNumber === stoneEdit.slot);
    if (JSON.stringify(confirmed) !== JSON.stringify(proposed) || stoneEdit.refreshedCertificate) {
      onGemstonePending?.({ kind: "gemstone", apply: draftValid ? applyStoneEdit : undefined,
        reason: draftValid ? undefined : gemstoneReason, discard: () => setStoneEdit(undefined) });
    } else onGemstonePending?.();
  });
  useLayoutEffect(() => {
    if (step !== "gemstone") return;
    return () => {
      onGemstonePending?.();
      setStoneEdit(undefined);
    };
  }, [onGemstonePending, step]);

  const beginStoneEdit = (slot: number, choice?: StudioDesignStone) => {
    setBrowsingCategory(choice?.kind === "certified" ? "certified" : "standard");
    setStoneEdit({ slot, choice });
  };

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
        {lockedPreset ? <AtelierMaterialChoices material={variantId} onMaterial={chooseVariant}
          choices={variants.map((option) => ({
            id: option.id, name: option.materialName, code: option.materialCode,
            disabled: option.inStock === false,
            detail: option.inStock === false ? "Out of stock" : variants.some((other) => other.id !== option.id && other.materialName === option.materialName)
              ? `Sizes ${option.minSize}–${option.maxSize} · Standard ${option.standardSize}` : undefined,
          }))} /> : <div role="group" aria-label="Choose material" className={productStyles.swatches}>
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
        </div>}
        {adjustmentNote && <p role="status" className="mt-3 text-sm text-shop-muted">{adjustmentNote}</p>}
        {configurationIssue?.step === "gemstone" && <div className="mt-3 space-y-1 border-t border-ring-primary/15 pt-3">
          <p role="status" className="text-sm text-shop-muted">{configurationIssue.message}</p>
          <Button type="button" variant="customer-tertiary" size="customer" className="px-2" onClick={onReviewGemstone}>Review gemstone</Button>
        </div>}
        {stockIssue && <p role="status" className="mt-2 text-sm text-customer-error">{issue}</p>}
      </div>;
    case "size":
      if (lockedPreset && variant && registerPending && onSizeContinue) return step === "size" ? <OriginalRingSize
        id="studio-field-size" sizes={catalogSizes} value={sizeValid ? targetSize : ""}
        validateSize={(value) => isStudioSize(value, variant)}
        issue={sizeUnverified ? "Select your ring size again to confirm it." : adjustmentNote || undefined}
        onPendingEdit={onSizePending} onContinue={onSizeContinue}
        onChoose={(value) => {
          if (!isStudioSize(value, variant)) return "rejected";
          setTargetSize(value); setSizeUnverified(false); setAdjustmentNote("");
          return "committed";
        }} /> : null;
      return variant ? <PresetSizeWheel id={step === "size" ? "studio-field-size" : `studio-field-size-${ringId}`} value={targetSize} variant={variant} variants={[variant]}
        studio={{ active: step === "size", confirmSize: sizeUnverified }}
        issue={sizeUnverified ? "Choose your ring size again to continue." : adjustmentNote || undefined} resizeFee={quoteMatches ? quote?.breakdown.resizeFee : undefined}
        onChoose={(value) => { setTargetSize(value); setAdjustmentNote(""); setSizeUnverified(false); }} />
        : <p className="text-sm text-shop-muted">Choose a material to see its available sizes.</p>;
    case "gemstone":
      if (lockedPreset && gemstoneCatalog === "ready" && !stoneEdit) return <div className="grid gap-3">
        <h3 className="font-semibold">Your gemstones</h3>
        {!positions.length && !selected.length && <p className="text-sm text-shop-muted">This material has no published gemstone settings.</p>}
        {(positions.length > 0 || selected.length > 0) && <ul className="divide-y divide-ring-primary/15">
          {[...new Set([...positions.map(({ slotNumber }) => slotNumber), ...selected.map(({ stone }) => stone.slotNumber)])].map((slot) => {
            const setting = positions.find(({ slotNumber }) => slotNumber === slot);
            const chosen = selected.find(({ stone }) => stone.slotNumber === slot);
            const available = materialStatus === "ready" && Boolean(setting?.standard.some(({ inStock }) => inStock !== false) || setting?.certified.length);
            const label = chosen && stoneLabel(chosen.name, chosen.option?.shape);
            return <li key={slot} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <StoneSwatchArtwork name={chosen?.name ?? "No gemstone"} shape={chosen?.option?.shape} color={chosen?.option?.color} />
                <div className="min-w-0">
                <strong>{label?.title ?? (setting?.required ? "Gemstone required" : "Empty setting")}</strong>
                <p className="text-xs text-shop-muted">Position {slot}{setting?.required && " · Required"}
                  {chosen && !chosen.valid && " · Needs review"}
                  {!available && " · No eligible options"}</p>
                {label?.detail && <p className="text-xs text-shop-muted">{label.detail}</p>}
                </div>
              </div>
              {(available || chosen && setting && !setting.required && materialStatus === "ready") &&
                <Button type="button" size="customer-sm" variant="customer-secondary" onClick={() => beginStoneEdit(slot, chosen?.stone)}>
                  {chosen ? "Edit" : "Add gemstone"}
                </Button>}
              {!setting && chosen && <Button type="button" size="customer-sm" variant="customer-tertiary"
                onClick={() => setRemoveUnavailableStone(slot)}>Remove incompatible stone</Button>}
            </li>;
          })}
        </ul>}
        <StandardConfirmation atelierMotion open={step === "gemstone" && removeUnavailableStone !== undefined}
          onOpenChange={(open) => { if (!open) setRemoveUnavailableStone(undefined); }} destructive
          title="Remove this gemstone?" description="Its setting is unavailable for the selected metal. You can keep the stone by choosing a compatible metal."
          cancelLabel="Keep gemstone" confirmLabel="Remove gemstone" onConfirm={() => {
            if (removeUnavailableStone === undefined || positions.some(({ slotNumber }) => slotNumber === removeUnavailableStone)) return false;
            commitStone(removeUnavailableStone);
            return true;
          }} />
        <p className="text-sm text-shop-muted">Gemstones can be previewed in the published settings for this preset.</p>
        {stonesUnverified && <p className="text-sm text-shop-muted">Some saved selections are unreadable. Confirm removal of those unreadable selections before purchase.</p>}
        {stonesUnverified && <Button variant="customer-secondary" size="customer-sm" type="button" onClick={() => setStonesUnverified(false)}>Remove unreadable selections</Button>}
      </div>;
      return <>
      {lockedPreset && editingPosition && <h3 className="mb-2 font-semibold">Position {editingPosition.slotNumber}
        {editingPosition.required && <span className="ml-2 text-xs text-shop-muted">Required setting</span>}
      </h3>}
      {!lockedPreset && stonesUnverified && <p className="mb-2 text-sm text-shop-muted" role="status">
        Some saved gemstones could not be read. <button type="button" className="min-h-11 underline"
          onClick={() => setStonesUnverified(false)}>Remove unreadable selections</button>
      </p>}<PublishedGemstonePanel templateId={templateId} variantId={variantId}
        hasSettings={Boolean(catalog.standardStones?.length || catalog.certifiedSlots.length || catalog.requiredSlots?.length)}
        pending={gemstoneCatalog === "loading"} unavailable={gemstoneCatalog !== "ready"} retry={gemstoneRequest.refresh} atelier={lockedPreset}
        positions={positions} position={lockedPreset ? editingPosition : position} category={browsingCategory} singleSetting={lockedPreset}
        selected={selected} selectedAtPosition={lockedPreset ? stoneEdit?.choice : selectedAtPosition} needsReview={!lockedPreset && selectionNeedsReview}
        quotePrice={!lockedPreset && quoteMatches ? quotedStones.find(({ slotNumber }) => slotNumber === position?.slotNumber)?.price : undefined}
        changeMaterial={onChangeMaterial} onSlot={setBrowsingSlot} onCategory={setBrowsingCategory}
        onRemove={(slot) => {
          if (lockedPreset) setStoneEdit((current) => current?.slot === slot ? { slot } : current);
          else commitStone(slot);
        }}
        onStandard={(option) => chooseStone({ kind: "standard", optionId: option.optionId, slotNumber: option.slotNumber })}
        onCertified={(stone) => chooseStone({ kind: "certified", ...stone })} />
        {lockedPreset && stoneEdit && <div className="mt-4 grid gap-2">
          <p role="status" className="text-sm text-shop-muted">{draftValid
            ? stoneEdit.choice ? "Preview ready. Apply to keep this gemstone." : "This setting will be left empty."
            : gemstoneReason}</p>
          <StudioActionRow>
            <StudioActionButton intent="secondary" onClick={() => {
              onGemstonePending?.();
              setStoneEdit(undefined);
            }}>Cancel placement</StudioActionButton>
            <StudioActionButton disabled={!draftValid} onClick={applyStoneEdit}>Apply gemstone changes</StudioActionButton>
          </StudioActionRow>
        </div>}
      </>;
    case "package": {
      if (signatureDemo) return <PersonalizationSection ringId={templateId} exitHref={demoExitHref} heading={false} atelier={atelier}
        supported={packages} />;
      return <><PublishedPersonalizationPanel value={availablePackage ? bioByPackage[availablePackage] : undefined}
        allowed={packages.map((item) => bioByPackage[item])}
        prices={{ none: "Included", fingerprint: fingerprintPrice.text, soundwave: soundWavePrice.text }}
        setupStatus={lockedPreset ? engravingSetup : undefined}
        atelierCards={lockedPreset}
        textEngraving={lockedPreset && previewAccountId ? { value: textEngraving, atelier, onSave: setTextEngraving } : undefined}
        retryPrices={fingerprintPrice.retry || soundWavePrice.retry ? () => {
          fingerprintPrice.retry?.();
          soundWavePrice.retry?.();
        } : undefined}
        engraving={previewAccountId && engravingKind && availablePackage && availablePackage !== "NONE" ? {
          label: currentPreview?.prepared || hasServicePreference ? "Edit" : "Set up",
          run: (trigger) => atelier.openPublished(previewScope, availablePackage, signature.sample.code, trigger,
            (code) => {
              signature.select(code);
              setEngravingCodes((current) => ({ ...current, [engravingKind]: code }));
            }, {
              handoffScope: shareSignaturePreview ? publishedPreviewScope(previewAccountId, templateId, variantId) : undefined,
              savedChoice: savedSignatureChoice(availablePackage), onPreference: keepSignaturePreference,
            }),
        } : undefined}
        onPackage={(bio, trigger) => {
          const selected = packages.find((item) => bioByPackage[item] === bio);
          if (selected) {
            if (selected === personalizationPackage) return;
            if (lockedPreset && selected === "NONE" && personalizationPackage && personalizationPackage !== "NONE" &&
              (currentPreview?.prepared || memoryIncluded)) {
              engravingControl.current = trigger;
              setRemoveEngraving(personalizationPackage);
              return;
            }
            setPackage(selected);
            if (!lockedPreset || selected === "NONE") setIncludeMemory(false);
          }
        }}
        legacyCare={includeCarePlan ? retailCarePlanLabel : undefined} />
        {lockedPreset && <StandardConfirmation atelierMotion open={step === "package" && Boolean(removeEngraving)}
          title="Choose no engraving?" description="This removes engraving and Digital Memory from your current selection. You can return to your saved preview in this tab."
          cancelLabel="Keep engraving" confirmLabel="Choose no engraving"
          onOpenChange={(open) => { if (!open) setRemoveEngraving(undefined); }}
          onCloseAutoFocus={(event) => {
            const control = engravingControl.current;
            if (!control?.isConnected) return;
            event.preventDefault();
            control.focus({ preventScroll: true });
          }}
          onConfirm={() => {
            if (!removeEngraving || personalizationPackage !== removeEngraving || !packages.includes("NONE")) return false;
            setPackage("NONE");
            setIncludeMemory(false);
            setMemoryDraftStatus(undefined);
            return true;
          }} />}
      </>;
    }
    }
  }
  if (step === "ready") return null;

  return <div className={`${productStyles.controlTokens} min-w-0`}>
    {(["material", "size", "gemstone", "package"] as const).map((tool) => <div key={tool} hidden={step !== tool} className="min-w-0">
      {field(tool)}
      {tool === "package" && !signatureDemo && isDigitalSignatureService(availablePackage) &&
        <PublishedMemoryPanel headingId={step === "package" ? "studio-memory-invitation" : undefined}
          value={memoryIncluded} onChange={(value) => {
            if (!value) setMemoryDraftStatus(undefined);
            setIncludeMemory(value);
          }} keepsake={keepsake} service={availablePackage} onDraftStatus={setMemoryDraftStatus} />}
    </div>)}
  </div>;
}
