import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";
import type { StandardStoneOption } from "@/lib/catalog/public-catalog";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { formatVND } from "@/lib/formatters";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { EngravingExamples } from "../engraving-examples";
import { StudioBenefitPreview } from "../studio-benefit-preview";

export function StudioOption({ selected, disabled, onSelect, children }: {
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return <button type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect}
    className="flex min-h-13 w-full items-center gap-3 border-b border-ring-primary/15 px-2 py-2.5 text-left text-sm enabled:hover:bg-ring-primary/5 aria-pressed:bg-ring-primary/5 aria-pressed:font-semibold disabled:opacity-55">
    <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
    <span aria-hidden className="size-4 shrink-0">{selected && <Check size={16} />}</span>
  </button>;
}

export function PublishedGemstonePanel({ templateId, variantId, pending, unavailable, retry, standardOptions, standard, certified,
  certifiedSlots, slot, needsReview, quotePrice, changeMaterial, onSlot, onStandard, onCertified }: {
  templateId: string;
  variantId: string;
  pending: boolean;
  unavailable: boolean;
  retry: () => void;
  standardOptions: StandardStoneOption[];
  standard?: StandardStoneOption;
  certified?: CertifiedStoneView;
  certifiedSlots: number[];
  slot?: number;
  needsReview: boolean;
  quotePrice?: number;
  changeMaterial: () => void;
  onSlot: (slot: number) => void;
  onStandard: (option?: StandardStoneOption) => void;
  onCertified: (stone?: CertifiedStoneView) => void;
}) {
  return <div className="space-y-4">
    {needsReview && <p role="alert" className="text-sm text-red-800">Review your gemstone for this material. Choose a compatible stone or continue without one.</p>}
    <StudioOption selected={!needsReview && !standard && !certified} onSelect={() => onStandard()}>
      <span>Without gemstone<span className="block text-xs font-normal text-shop-muted">Keep the original design.</span></span>
    </StudioOption>
    {unavailable && (pending ? <div role="status" className="space-y-2">
      <span className="sr-only">Loading gemstone options…</span>
      <div aria-hidden className="h-12 bg-ring-primary/8 motion-safe:animate-pulse" />
    </div> : <div className="text-sm">
      <p role="alert">Gemstone options are temporarily unavailable.</p>
      <button type="button" className="min-h-10 font-semibold underline underline-offset-4" onClick={retry}>Try again</button>
    </div>)}
    {!unavailable && !standardOptions.length && !certifiedSlots.length && <div className="text-sm text-shop-muted">
      <p>Gemstones are currently unavailable for this material.</p>
      <button type="button" className="min-h-11 font-semibold text-ring-primary underline underline-offset-4" onClick={changeMaterial}>Change material</button>
    </div>}
    {standardOptions.length > 0 && <section aria-label="Standard gemstones">
      <h3 className="font-serif text-xl">Standard gemstones</h3>
      {standardOptions.map((option) => {
        const selected = standard?.optionId === option.optionId && standard.slotNumber === option.slotNumber;
        return <StudioOption key={`${option.slotNumber}:${option.optionId}`} selected={selected}
          disabled={option.inStock === false} onSelect={() => onStandard(option)}>
          <span className="min-w-0 wrap-anywhere">{option.name}<span className="block text-xs font-normal text-shop-muted">
            Position {option.slotNumber}{option.inStock === false ? " · Out of stock" : ""}
            {selected && quotePrice !== undefined ? ` · ${formatVND(quotePrice)}` : ""}
          </span></span>
        </StudioOption>;
      })}
    </section>}
    {slot !== undefined && <section aria-label="Certified gemstones">
      <h3 className="font-serif text-xl">Certified gemstones</h3>
      {certifiedSlots.length > 1 && <div role="group" aria-label="Gemstone position" className="mt-2 flex flex-wrap gap-2">
        {certifiedSlots.map((position) => <button type="button" key={position} aria-pressed={position === slot} onClick={() => onSlot(position)}
          className="min-h-10 border border-ring-primary/20 px-3 text-sm aria-pressed:border-ring-primary aria-pressed:bg-ring-primary/5 aria-pressed:font-semibold">
          Position {position}
        </button>)}
      </div>}
      {certifiedSlots.length === 1 && <p className="text-sm text-shop-muted">Position {slot}</p>}
      <CertifiedStonePicker inline key={`${variantId}:${slot}`} templateId={templateId} variantId={variantId}
        slotNumber={slot} selected={certified?.slotNumber === slot ? certified : undefined} onSelect={onCertified} />
    </section>}
    {certified && certified.slotNumber !== slot && <p className="wrap-anywhere text-sm text-shop-muted">
      Selected certificate {certified.certificate} · Position {certified.slotNumber}
    </p>}
  </div>;
}

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, memory, onMemory, care, onCare, planFee,
  planLoading, planUnpriced, retryPlan }: {
  value?: BioOption;
  allowed: BioOption[];
  prices: Partial<Record<BioOption, string>>;
  onPackage: (value: BioOption) => void;
  memory: boolean;
  onMemory: (value: boolean) => void;
  care: boolean;
  onCare: (value: boolean) => void;
  planFee?: number;
  planLoading: boolean;
  planUnpriced: boolean;
  retryPlan?: () => void;
}) {
  return <div className="space-y-6">
    <div role="group" aria-label="Personalization package">
      {BIO_OPTIONS.filter(({ id }) => allowed.includes(id)).map(({ id, label, description }) => <StudioOption key={id}
        selected={value === id} onSelect={() => onPackage(id)}>
        <span className="min-w-0 flex-1">{id === "fingerprint" ? "Fingerprint" : label}
          <span className="mt-1 block text-xs font-normal text-shop-muted">{description}</span>
        </span>
        {prices[id] && <span className="shrink-0 text-right text-xs tabular-nums text-shop-muted">{prices[id]}</span>}
      </StudioOption>)}
    </div>
    {(value === "fingerprint" || value === "soundwave") && <>
      <div className="space-y-2">
        <p className="text-sm leading-relaxed text-shop-muted">Your engraving is prepared after checkout. These examples show how it can look.</p>
        <EngravingExamples key={value} kind={value} editorial />
      </div>
      <section aria-label="Included benefits" className="space-y-3 border-t border-ring-primary/15 pt-4">
        <h3 className="font-serif text-xl">Included benefits</h3>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-ring-primary" checked={memory}
            onChange={(event) => onMemory(event.currentTarget.checked)} />
          <span><strong className="block">{value === "soundwave" ? "Digital Memory with WebAR" : "Digital Memory"}</strong>
            <span className="text-shop-muted">Included with your package.</span></span>
        </label>
        <StudioBenefitPreview kind={value === "soundwave" ? "ar" : "memory"} />
      </section>
    </>}
    <section aria-label="Optional care" className="space-y-3 border-t border-ring-primary/15 pt-4">
      <h3 className="font-serif text-xl">Optional care</h3>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 size-4 shrink-0 accent-ring-primary" checked={care}
          disabled={!care && planFee === undefined} onChange={(event) => onCare(event.currentTarget.checked)} />
        <span><strong className="block">{retailCarePlanLabel}</strong>
          <span role="status" className="block">{planFee !== undefined ? `+${formatVND(planFee)}`
            : planLoading ? "Getting price…" : planUnpriced ? "Price not published yet" : "Price unavailable"}</span>
          <span className="mt-1 block text-shop-muted">Up to two services per 12 months, starting after handover.</span></span>
      </label>
      {retryPlan && <button type="button" onClick={retryPlan} className="min-h-10 text-sm font-semibold underline underline-offset-4">Retry plan price</button>}
    </section>
  </div>;
}
