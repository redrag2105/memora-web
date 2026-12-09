"use client";

import { useId, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ruler } from "lucide-react";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { MaterialPanel } from "@/components/shop/designer/panels/material-panel";
import { PackageChoices } from "@/components/shop/designer/panels/package-choices";
import { pressable } from "@/components/shop/designer/constants";
import type { BioOption } from "@/components/shop-3d/ring-studio-config";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { publicRingPackageNames, type PublicRingPackage, type StandardStoneOption } from "@/lib/catalog/public-catalog";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { retailCarePlanCode, retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { studioEstimateSchema, studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { useCatalogRequest } from "./use-catalog-request";
import { StudioBenefitPreview } from "../shop/designer/studio-benefit-preview";

const bioByPackage: Record<PublicRingPackage, BioOption> = {
  NONE: "none", FINGERPRINT: "fingerprint", SOUNDWAVE: "soundwave",
};
const controlClass = "w-full rounded-xl border border-ring-primary/20 bg-white/75 px-4 py-3 text-center text-lg focus-visible:outline-2 focus-visible:outline-ring-primary";
const unavailable = "The estimate is temporarily unavailable. Please try again.";

export type PublicRingStudioStep = "material" | "size" | "gemstone" | "package" | "ready";
export type StudioRingProgress = {
  material: string;
  size: string;
  packageLabel: string;
  gemstone: string;
  selection?: AccountCartAddSelection;
  estimating: boolean;
};

export function PublicRingEstimate({ ringId, ring, step, saved, seed, onConfiguration }: {
  ringId: string;
  ring: StudioRing;
  step?: PublicRingStudioStep;
  saved: boolean;
  seed?: CartDesignSeed;
  onConfiguration: (id: string, progress: StudioRingProgress) => void;
}) {
  const { templateCode, templateId, variants, defaultVariantId, packages } = ring;
  const headingId = useId();
  const initialVariant = defaultVariantId === undefined ? variants[0] : variants.find(({ id }) => id === defaultVariantId);
  const [variantId, setVariantId] = useState(seed?.variantId ?? initialVariant?.id ?? "");
  const [targetSize, setTargetSize] = useState(String(seed?.targetSize ?? initialVariant?.standardSize ?? ""));
  const [personalizationPackage, setPackage] = useState(seed?.personalizationPackage ?? (packages.includes("NONE") ? "NONE" : packages[0]));
  const [selectedStandard, setSelectedStandard] = useState<Pick<StandardStoneOption, "optionId" | "slotNumber"> | undefined>(seed?.standard);
  const [certifiedStone, setCertifiedStone] = useState<CertifiedStoneView | undefined>(seed?.certified);
  const [slotSelection, setSlotSelection] = useState(seed?.certified?.slotNumber);
  const [materialChangeNote, setMaterialChangeNote] = useState("");
  const [needsStoneReview, setNeedsStoneReview] = useState(false);
  const [includeCarePlan, setIncludeCarePlan] = useState(seed?.carePlan ?? false);

  const [includeMemory, setIncludeMemory] = useState(seed?.memoryEnabled ?? true);
  const variant = variants.find(({ id }) => id === variantId);
  const size = Number(targetSize);
  const sizeValid = Boolean(variant && targetSize && Number.isFinite(size) && size >= variant.minSize && size <= variant.maxSize);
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
  const quoteMatches = Boolean(!needsStoneReview && quote && personalizationPackage &&
    gemstone?.optionId === (certifiedStone?.optionId ?? standardOptionId) &&
    gemstone?.slotNumber === (certifiedStone?.slotNumber ?? standardSlot) &&
    gemstone?.certifiedGemstoneId === certifiedStone?.id && gemstone?.priceVersionId === certifiedStone?.priceVersionId &&
    (!certifiedStone || gemstone?.price === certifiedStone.price) &&
    quote.carePlan?.code === (includeCarePlan ? retailCarePlanCode : undefined) &&
    (personalizationPackage !== "NONE" || quote.breakdown.personalizationFee === 0));
  const error = selectionNeedsReview ? "Review the gemstone before saving this ring."
    : variant?.inStock === false ? "This material is out of stock. Choose another material."
      : estimate.error ?? (estimate.data !== undefined && !quoteMatches ? unavailable : undefined);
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
      selection, estimating: estimate.loading });
  }, [ringId, onConfiguration, materialName, targetSize, packageLabel, gemstoneName, variantId,
    quoteMatches, quote, personalizationPackage, templateCode, templateId, size, includeMemory, gemstone, estimate.loading]);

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
    setMaterialChangeNote([
      !hasSize && `Size changed to ${next.standardSize} for this material.`,
      reviewStone && "Review the gemstone for this material before saving.",
    ].filter(Boolean).join(" "));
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
      return <div className="space-y-2"><MaterialPanel value={variantId} onChange={chooseVariant} options={variants.map((option) => ({
        id: option.id,
        label: [option.materialName,
          variants.some((other) => other.id !== option.id && other.materialName === option.materialName) ? `Size ${option.standardSize}` : undefined,
          option.inStock === false ? "Out of stock" : undefined].filter(Boolean).join(" · "),
        swatch: metalPreviewColor(option.materialName),
      }))} />
        {materialChangeNote && <p role="status" className="text-center text-sm text-shop-muted">{materialChangeNote}</p>}
      </div>;
    case "size":
      return <div className="mx-auto flex max-w-xs flex-col items-center gap-4 pt-3 text-center">
        <label htmlFor={headingId} className="text-sm font-semibold">Target size</label>
        <input id={headingId} type="number" inputMode="decimal" step="any" min={variant?.minSize} max={variant?.maxSize}
          value={targetSize} disabled={!variant} className={controlClass} aria-describedby={`${headingId}-range`}
          onChange={({ currentTarget }) => setTargetSize(currentTarget.value)} />
        <p id={`${headingId}-range`} className="text-sm text-shop-muted">{!variant ? "Choose a material first."
          : variant.minSize === variant.maxSize ? `Standard size ${variant.standardSize}`
            : `Available sizes ${variant.minSize}–${variant.maxSize}`}</p>
        {sizeValid && variant && size !== variant.standardSize && <p role="status" className="min-h-5 text-sm font-medium">
          {estimate.loading ? null : resizeFee === 0 ? "No extra charge for this size"
            : resizeFee !== undefined ? `Size adjustment +${formatVND(resizeFee)}` : "Size adjustment price unavailable"}
        </p>}
        <Link href="/sizing" target="_blank" rel="noopener noreferrer" className={cn(tw.btnOutline, "inline-flex items-center gap-2 px-4 py-2")}>
          <Ruler size={17} aria-hidden /> Size guide
        </Link>
      </div>;
    case "gemstone":
      return <div className="mx-auto max-w-2xl space-y-4 pt-2">
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-medium">Standard gemstones</legend>
          {selectionNeedsReview && <p role="status" className="text-sm text-shop-muted">Choose a gemstone or continue without one.</p>}
          <button type="button" aria-pressed={!needsStoneReview && !selectedStandard && !certifiedStone}
            className={cn(pressable, tw.btnOutline, "w-fit px-4 py-2 aria-pressed:border-ring-primary aria-pressed:bg-white")}
            onClick={() => { setSelectedStandard(undefined); setCertifiedStone(undefined); setNeedsStoneReview(false); setMaterialChangeNote(""); }}>No gemstone</button>
          {supportedStones.map((option) => <button key={`${option.slotNumber}:${option.optionId}`} type="button" disabled={option.inStock === false}
            aria-pressed={standard?.optionId === option.optionId && standard.slotNumber === option.slotNumber}
            className="rounded-lg border border-ring-primary/20 bg-white/55 px-4 py-2.5 text-left text-sm enabled:cursor-pointer enabled:hover:bg-white disabled:opacity-60 aria-pressed:border-ring-primary"
            onClick={() => { setSelectedStandard(option); setCertifiedStone(undefined); setNeedsStoneReview(false); setMaterialChangeNote(""); }}>
            {option.name} · Slot {option.slotNumber}{option.inStock === false ? " · Out of stock" : ""}
          </button>)}
          {catalog.standardStones === undefined ? gemstoneRequest.loading ? <div role="status">
            <span className="sr-only">Loading gemstone options…</span>
            <div aria-hidden className="h-11 rounded-lg bg-customer-disabled motion-safe:animate-pulse" />
          </div> : <div className="text-sm">
            <p role="alert">Gemstone options are temporarily unavailable.</p>
            <button type="button" className="mt-2 font-semibold underline underline-offset-4" onClick={gemstoneRequest.refresh}>Try again</button>
          </div> : !supportedStones.length && <p className="text-sm text-shop-muted">No standard gemstones available for this selection.</p>}
        </fieldset>
        {variant && certifiedSlot !== undefined && <>
          {certifiedSlots.length > 1 && <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium">Gemstone position</legend>
            {certifiedSlots.map((slot) => <button type="button" key={slot} aria-pressed={slot === certifiedSlot}
              className={cn(tw.btnOutline, "px-4 py-2", slot === certifiedSlot && "border-ring-accent bg-white")}
              onClick={() => setSlotSelection(slot)}>
              Slot {slot}
            </button>)}
          </fieldset>}
          <CertifiedStonePicker key={`${variant.id}:${certifiedSlot}`} templateId={templateId} variantId={variant.id}
            slotNumber={certifiedSlot} selected={certifiedStone?.slotNumber === certifiedSlot ? certifiedStone : undefined} onSelect={(stone) => {
              if (stone) setSelectedStandard(undefined);
            setCertifiedStone(stone);
            setNeedsStoneReview(false);
            setMaterialChangeNote("");
            }} />
        </>}
        {variant && catalog.certifiedOptions && !certifiedSlots.length && <p className="text-sm text-shop-muted">
          No certified gemstones available for this selection.
        </p>}
        {certifiedStone && certifiedStone.slotNumber !== certifiedSlot && <p className="text-sm text-shop-muted">
          Selected certificate {certifiedStone.certificate} · Slot {certifiedStone.slotNumber}
        </p>}
      </div>;
    case "package":
      return <div className="mx-auto max-w-2xl space-y-4 pt-2">
        <PackageChoices value={personalizationPackage ? bioByPackage[personalizationPackage] : null}
          priceLabels={{ none: "Included", fingerprint: packageFee(fingerprintQuote), soundwave: packageFee(soundWaveQuote) }}
          allowed={packages.map((item) => bioByPackage[item])} onChange={(bio) => {
            const selected = packages.find((item) => bioByPackage[item] === bio);
            if (selected && selected !== personalizationPackage) {
              setPackage(selected);
            }
          }} />
        <fieldset className="grid gap-3 rounded-2xl border border-ring-accent/35 bg-white/55 p-4">
          <legend className="px-1 font-medium">Options for this ring</legend>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 accent-ring-primary" checked={includeCarePlan}
              disabled={!includeCarePlan && planFee === undefined}
              onChange={(event) => setIncludeCarePlan(event.currentTarget.checked)} />
            <span><span className="block font-medium">{retailCarePlanLabel}</span>
              <span className="block text-sm font-medium" role="status">{planFee !== undefined ? `+${formatVND(planFee)}`
                : planResult.loading ? "Loading plan price…" : planUnpriced ? "Price not published yet" : "Plan price unavailable"}</span>
              <span className="text-sm text-shop-muted">Up to two services per 12 months, starting after handover.</span></span>
          </label>
          {planResult.error && <button type="button" onClick={planResult.refresh}
            className="w-fit cursor-pointer text-sm font-semibold underline underline-offset-4">Retry plan price</button>}
          {personalizationPackage && personalizationPackage !== "NONE" && <div className="grid gap-2">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 accent-ring-primary" checked={includeMemory}
              onChange={(event) => setIncludeMemory(event.currentTarget.checked)} />
            <span><span className="block font-medium">{personalizationPackage === "SOUNDWAVE" ? "Digital Memory with WebAR" : "Digital Memory"} · Included</span>
              <span className="text-sm text-shop-muted">Included with your personalization package.</span></span>
          </label>
          <StudioBenefitPreview kind={personalizationPackage === "SOUNDWAVE" ? "ar" : "memory"} />
          </div>}
        </fieldset>
      </div>;
    case "ready":
      return error ? <div className="text-center text-sm">
        <p role="alert" className="text-red-800">{error}</p>
        {!selectionNeedsReview && variant?.inStock !== false &&
          <button type="button" className={cn(pressable, tw.btnOutline, "mt-2 px-4 py-2")} onClick={estimate.refresh}>Retry estimate</button>}
      </div> : null;
  }
}
