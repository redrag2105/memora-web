import { StudioOption } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";
import { formatVND } from "@/lib/formatters";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { EngravingExamples } from "../engraving-examples";
import { StudioBenefitPreview } from "../studio-benefit-preview";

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
          {(planFee !== undefined || !planLoading) && <span role="status" className="block">{planFee !== undefined ? `+${formatVND(planFee)}`
            : planUnpriced ? "Price not published yet" : "Price unavailable"}</span>}
          <span className="mt-1 block text-shop-muted">Up to two services per 12 months, starting after handover.</span></span>
      </label>
      {retryPlan && <button type="button" onClick={retryPlan} className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>Retry plan price</button>}
    </section>
  </div>;
}
