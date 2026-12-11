import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { StudioOption, studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { StandardStoneOption } from "@/lib/catalog/public-catalog";
import type { StudioDesignStone } from "@/lib/catalog/studio-draft";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import type { StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { formatVND } from "@/lib/formatters";
import { CircleAlert } from "lucide-react";

const optionsNotice = "rounded-xl border border-ring-accent/50 bg-ring-accent/12 p-4 text-sm text-customer-ink";

export type StudioGemstoneCategory = "standard" | "certified";

export function PublishedGemstonePanel({ templateId, variantId, pending, unavailable, retry, positions, position, category, selected,
  selectedAtPosition, needsReview, quotePrice, changeMaterial, onSlot, onCategory, onStandard, onCertified, onRemove }: {
  templateId: string;
  variantId: string;
  pending: boolean;
  unavailable: boolean;
  retry: () => void;
  positions: StudioGemstonePosition[];
  position?: StudioGemstonePosition;
  category?: StudioGemstoneCategory;
  selected: { stone: StudioDesignStone; name: string; valid: boolean }[];
  selectedAtPosition?: StudioDesignStone;
  needsReview: boolean;
  quotePrice?: number;
  changeMaterial: () => void;
  onSlot: (slot: number) => void;
  onCategory: (category: StudioGemstoneCategory) => void;
  onStandard: (option: StandardStoneOption) => void;
  onCertified: (stone: CertifiedStoneView) => void;
  onRemove: (slot: number) => void;
}) {
  const hasStandard = positions.some((slot) => slot.standard.length);
  const hasCertified = positions.some((slot) => slot.certified.length);
  const browsing = hasCertified ? (hasStandard ? category ?? "standard" : "certified") : "standard";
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
    if (!slot.standard.length) return <p role="status" className="py-3 text-sm text-shop-muted">No standard gemstones for this position.</p>;
    return <ul>
      {slot.standard.map((option) => {
        const selected = standard?.optionId === option.optionId && standard.slotNumber === option.slotNumber;
        return <li key={option.optionId}>
          <StudioOption selected={selected} disabled={option.inStock === false} onSelect={() => onStandard(option)}>
            <span className="min-w-0 flex-1 wrap-anywhere font-medium">
              {option.name}
              {(option.shape || option.inStock === false) && <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs font-normal text-shop-muted">
                {option.shape && <span className="capitalize">{option.shape.replaceAll("_", " ").toLowerCase()}</span>}
                {option.inStock === false && <span>Out of stock</span>}
              </span>}
            </span>
            {selected && quotePrice !== undefined && <span className="shrink-0 text-xs tabular-nums text-shop-muted">{formatVND(quotePrice)}</span>}
          </StudioOption>
        </li>;
      })}
    </ul>;
  }

  return <div className="space-y-4">
    {needsReview && <p role="status" className="text-sm text-red-800">Choose a compatible gemstone for this material. You can leave optional positions empty.</p>}
    {position && <div>
      <p className="mb-2 text-sm font-medium">Gemstone position</p>
      {positions.length > 1 ? <div role="group" aria-label="Gemstone position" className="flex flex-wrap gap-2">
        {positions.map(({ slotNumber, required }) => <button key={slotNumber} type="button" className={studioSelection}
          aria-pressed={slotNumber === position.slotNumber} onClick={() => onSlot(slotNumber)}>
          Position {slotNumber}{required && " · Required"}
        </button>)}
      </div> : <p className="text-sm text-shop-muted">Position {position.slotNumber}{position.required && " · Required"}</p>}
    </div>}
    {position && !position.required && <StudioOption selected={!selectedAtPosition} onSelect={() => onRemove(position.slotNumber)}>
      <span>Without gemstone<span className="block text-xs font-normal text-shop-muted">Leave Position {position.slotNumber} empty.</span></span>
    </StudioOption>}
    {selected.length > 0 && <ul aria-label="Selected gemstones" className="divide-y divide-ring-primary/10 border-l-2 border-ring-accent px-3">
      {selected.map(({ stone, name, valid }) => <li key={stone.slotNumber} className="flex items-center justify-between gap-2 text-xs leading-relaxed text-shop-muted">
        <span className="min-w-0 wrap-anywhere"><strong className="font-semibold text-ring-primary">{name}</strong> · Position {stone.slotNumber}
          {stone.kind === "certified" && <> · {[stone.provider, stone.certificate].filter(Boolean).join(" ")}</>}
          {!valid && !unavailable && <span className="block text-red-800">Review this selection</span>}
        </span>
        {!unavailable && !positions.some((slot) => slot.slotNumber === stone.slotNumber && slot.required) &&
          <button type="button" aria-label={`Remove gemstone from Position ${stone.slotNumber}`} onClick={() => onRemove(stone.slotNumber)}
            className={buttonVariants({ variant: "customer-danger-link", size: "customer", className: "px-2" })}>Remove</button>}
      </li>)}
    </ul>}
    {unavailable ? (pending ? <div role="status" className="space-y-2">
      <span className="sr-only">Loading gemstone options…</span>
      <div aria-hidden className="h-12 bg-ring-primary/8 motion-safe:animate-pulse" />
    </div> : <div className={optionsNotice}>
      <p role="alert" className="flex items-start gap-2 font-semibold"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />Gemstone options are temporarily unavailable.</p>
      <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })} onClick={retry}>Try again</button>
    </div>) : !position ? <div className={optionsNotice}>
      <p role="status" className="flex items-start gap-2 font-semibold"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />Gemstones are currently unavailable for this material.</p>
      <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })} onClick={changeMaterial}>Change material</button>
    </div> : hasStandard && hasCertified ? <Tabs value={browsing}
      onValueChange={(value) => { if (value === "standard" || value === "certified") onCategory(value); }}>
      <TabsList aria-label="Gemstone category" variant="line"
        className="w-full justify-start gap-5 border-b border-ring-primary/15 p-0 group-data-horizontal/tabs:h-11">
        {(["standard", "certified"] as const).map((tab) => <TabsTrigger key={tab} value={tab}
          className="flex-none rounded-none px-2 capitalize text-shop-muted transition-colors group-data-horizontal/tabs:after:bottom-0 after:bg-ring-primary data-active:text-ring-primary motion-reduce:transition-none">{tab}</TabsTrigger>)}
      </TabsList>
      {(["standard", "certified"] as const).map((tab) => <TabsContent key={tab} value={tab} className="min-w-0 focus-visible:outline-2">
        {browsing === tab && renderOptions(tab, position)}
      </TabsContent>)}
    </Tabs> : <section aria-label={`${browsing} gemstones`}>{renderOptions(browsing, position)}</section>}
  </div>;
}
