import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { useId } from "react";
import { StoneSwatch, StoneSwatchArtwork } from "@/components/collection/product/gemstone-swatch";
import { GemstoneOptionCard } from "../artisan-options";
import atelierStyles from "../ivory-creation.module.css";
import productStyles from "@/components/collection/product/preset-product.module.css";
import type { StandardStoneOption } from "@/lib/catalog/public-catalog";
import type { StudioDesignStone } from "@/lib/catalog/studio-draft";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import type { StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { formatVND } from "@/lib/formatters";
import { CircleAlert } from "lucide-react";

const optionsNotice = "rounded-xl border border-ring-accent/50 bg-ring-accent/12 p-4 text-sm text-customer-ink";

export type StudioGemstoneCategory = "standard" | "certified";

export function PublishedGemstonePanel({ templateId, variantId, pending, unavailable, retry, positions, position, category, selected,
  selectedAtPosition, needsReview, quotePrice, changeMaterial, onSlot, onCategory, onStandard, onCertified, onRemove, hasSettings, singleSetting, atelier }: {
  templateId: string;
  variantId: string;
  pending: boolean;
  unavailable: boolean;
  hasSettings: boolean;
  singleSetting?: boolean;
  atelier?: boolean;
  retry: () => void;
  positions: StudioGemstonePosition[];
  position?: StudioGemstonePosition;
  category?: StudioGemstoneCategory;
  selected: { stone: StudioDesignStone; name: string; valid: boolean }[];
  selectedAtPosition?: StudioDesignStone;
  needsReview: boolean;
  quotePrice?: number;
  changeMaterial?: () => void;
  onSlot: (slot: number) => void;
  onCategory: (category: StudioGemstoneCategory) => void;
  onStandard: (option: StandardStoneOption) => void;
  onCertified: (stone: CertifiedStoneView) => void;
  onRemove: (slot: number) => void;
}) {
  const group = useId();
  const hasStandard = Boolean(position?.standard.length);
  const hasCertified = Boolean(position?.certified.length);
  const multiple = positions.length > 1;
  const standard = selectedAtPosition?.kind === "standard" ? selectedAtPosition : undefined;
  const certified = selectedAtPosition?.kind === "certified" ? selectedAtPosition : undefined;
  const usedCertificates = selected.flatMap(({ stone }) =>
    stone.kind === "certified" && stone.slotNumber !== position?.slotNumber ? [stone.id] : []);

  function renderOptions(tab: StudioGemstoneCategory, slot: StudioGemstonePosition) {
    if (tab === "certified") {
      return slot.certified.length ? <CertifiedStonePicker key={`${variantId}:${slot.slotNumber}`} templateId={templateId} variantId={variantId}
        slotNumber={slot.slotNumber} options={slot.certified} selected={certified} usedCertificates={usedCertificates} onSelect={onCertified} />
        : <p role="status" className="py-3 text-sm text-shop-muted">No certified gemstones for this position.</p>;
    }
    const certifiedChoice = certified && slot.certified.find(({ optionId }) => optionId === certified.optionId);
    if (atelier) return <div className={atelierStyles.gemGrid} role="group" aria-label={`Gemstones for position ${slot.slotNumber}`}>
      {!slot.required && <GemstoneOptionCard label="Without gemstones" artwork={<StoneSwatchArtwork name="No gemstone" />}
        selected={!selectedAtPosition} onSelect={() => onRemove(slot.slotNumber)} />}
      {slot.standard.map((option) => <GemstoneOptionCard key={option.optionId} label={option.name}
        artwork={<StoneSwatchArtwork name={option.name} shape={option.shape} color={option.color} />}
        selected={standard?.optionId === option.optionId} disabled={option.inStock === false}
        onSelect={() => onStandard(option)} />)}
      {certified && <GemstoneOptionCard label={certifiedChoice?.name ?? "Certified gemstone"}
        artwork={<StoneSwatchArtwork name={certifiedChoice?.name ?? "Certified gemstone"} shape={certifiedChoice?.shape} color={certifiedChoice?.color} />}
        selected onSelect={() => onCategory("certified")} />}
    </div>;
    return <div className={productStyles.gemSwatches} role="radiogroup" aria-required={slot.required || undefined}
      aria-label={multiple ? `Gemstones for Position ${slot.slotNumber}` : "Gemstone options"}>
      {!slot.required && <StoneSwatch group={group} name="No gemstone" selected={!selectedAtPosition} onSelect={() => onRemove(slot.slotNumber)} />}
      {slot.standard.map((option) => <StoneSwatch key={option.optionId} group={group}
        name={option.name} shape={option.shape} color={option.color} unavailable={option.inStock === false}
        selected={standard?.optionId === option.optionId} onSelect={() => onStandard(option)} />)}
      {certified && <StoneSwatch group={group} name={certifiedChoice?.name ?? "Certified gemstone"}
        shape={certifiedChoice?.shape} color={certifiedChoice?.color} selected onSelect={() => onCategory("certified")}
        onReselect={() => onCategory("certified")} />}
    </div>;
  }

  return <div className="space-y-3">
    {needsReview && <p role="status" data-studio-feedback="error" className="text-sm text-customer-error">Choose a compatible gemstone for this material. You can leave optional positions empty.</p>}
    {!singleSetting && position && multiple && <div role="group" aria-label="Gemstone position" className="flex flex-wrap gap-1.5">
        {positions.map(({ slotNumber, required }) => <button key={slotNumber} type="button" className={studioSelection} data-studio-selection=""
          aria-pressed={slotNumber === position.slotNumber} onClick={() => onSlot(slotNumber)}>
          Position {slotNumber}{required && " · Required"}
        </button>)}
    </div>}
    {!singleSetting && selected.some(({ stone, valid }) => multiple || !valid || stone.kind === "certified") && <ul aria-label="Selected gemstones" className="divide-y divide-ring-primary/10 border-l border-ring-accent pl-3">
      {selected.filter(({ stone, valid }) => multiple || !valid || stone.kind === "certified").map(({ stone, name, valid }) => <li key={stone.slotNumber} className="flex items-center justify-between gap-2 text-xs leading-relaxed text-shop-muted">
        <div className="min-w-0 wrap-anywhere"><strong className="font-semibold text-ring-primary">{name}</strong>{multiple && ` · Position ${stone.slotNumber}`}
          {stone.kind === "certified" && (stone.provider || stone.certificate) && <details>
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Certificate details</summary>
            <span className="block pb-2">{[stone.provider, stone.certificate].filter(Boolean).join(" · ")}</span>
          </details>}
          {!valid && !unavailable && <span data-studio-danger="" className="block text-customer-error">Review this selection</span>}
        </div>
        {!unavailable && !positions.some((slot) => slot.slotNumber === stone.slotNumber && slot.required) &&
          <button type="button" data-studio-danger="" aria-label={`Remove gemstone from Position ${stone.slotNumber}`} onClick={() => onRemove(stone.slotNumber)}
            className={buttonVariants({ variant: "customer-danger-link", size: "customer", className: "px-2" })}>Remove</button>}
      </li>)}
    </ul>}
    {unavailable ? (pending ? <div role="status" className="space-y-2">
      <span className="sr-only">Loading gemstone options…</span>
      <div aria-hidden className="h-12 bg-ring-primary/8 motion-safe:animate-pulse" />
    </div> : <div className={optionsNotice}>
      <p role="alert" className="flex items-start gap-2 font-semibold"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />Gemstone options are temporarily unavailable.</p>
      <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })} onClick={retry}>Try again</button>
    </div>) : !position ? <div>
      <p role="status" className="text-sm text-shop-muted">{hasSettings ? "No compatible gemstones for this material." : "This preset has no gemstone settings."}</p>
      {hasSettings && changeMaterial && <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })} onClick={changeMaterial}>Change material</button>}
    </div> : <>
      {position.required && !selectedAtPosition && <p role="status" className="text-sm text-shop-muted">{multiple
        ? "Choose a gemstone for this required position." : "Choose a gemstone to continue."}</p>}
      {(hasStandard || !position.required || certified) && renderOptions("standard", position)}
      {selectedAtPosition && quotePrice !== undefined && <p className={productStyles.stoneFee}>Selected stone · +{formatVND(quotePrice)}</p>}
      {hasCertified && <details open={category === "certified"}
        onToggle={(event) => onCategory(event.currentTarget.open ? "certified" : "standard")}>
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{!hasStandard && position.required ? "Choose a certified gemstone" : "Certified gemstones"}</summary>
        {category === "certified" && renderOptions("certified", position)}
      </details>}
    </>}
  </div>;
}
