import { StudioOption, studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";
import { formatVND } from "@/lib/formatters";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import type { StudioEngravingPreview, StudioEngravingStyle } from "@/lib/catalog/studio-engraving";
import { StudioBenefitPreview } from "../studio-benefit-preview";

type EngravingSelectorProps = {
  preview: StudioEngravingPreview;
  styles?: StudioEngravingStyle[];
  selected?: string;
  select: (code: string) => void;
  retry: () => void;
};

function EngravingSelector({ preview, styles, selected, select, retry }: EngravingSelectorProps) {
  const utilityAction = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });
  return <section className="space-y-2 border-b border-ring-primary/15 px-2 pt-2 pb-3">
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-2">
      <h3 className="font-sans text-sm font-medium" id="studio-engraving-styles">{preview.kind === "soundwave" ? "Engraving style" : "Fingerprint frame"}</h3>
      <a href="#studio-3d-preview" className={`${utilityAction} min-[768px]:hidden`}>3D preview</a>
    </div>
    {styles ? <div role="group" aria-labelledby="studio-engraving-styles" className="flex flex-wrap gap-2">
      {styles.map((style) => <button type="button" key={style.code} className={studioSelection}
        aria-pressed={selected === style.code} onClick={() => select(style.code)}>{style.name}</button>)}
    </div> : preview.status === "loading" && <div role="status" className="flex gap-2">
      <span className="sr-only">Loading engraving options…</span>
      <Skeleton className="h-11 w-20" /><Skeleton className="h-11 w-24" />
    </div>}
    {preview.status === "unavailable" && <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
      <p role="status">Engraving sample unavailable.</p>
      <button type="button" className={utilityAction} onClick={retry}>Retry samples</button>
    </div>}
    <p className="text-xs leading-relaxed text-shop-muted">Sample preview only. Personalize after checkout.</p>
  </section>;
}

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, memory, onMemory, care, onCare, planFee,
  planLoading, planUnpriced, retryPlan, engraving }: {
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
  engraving?: EngravingSelectorProps;
}) {
  return <div className="space-y-6">
    <div role="group" aria-label="Personalization package">
      {BIO_OPTIONS.filter(({ id }) => allowed.includes(id)).map(({ id, label, description }) => <div key={id}>
        <StudioOption selected={value === id} onSelect={() => onPackage(id)}>
          <span className="min-w-0 flex-1">{id === "fingerprint" ? "Fingerprint" : label}
            <span className="mt-1 block text-xs font-normal text-shop-muted">{description}</span>
          </span>
          {prices[id] && <span className="shrink-0 text-right text-xs tabular-nums text-shop-muted">{prices[id]}</span>}
        </StudioOption>
        {id === engraving?.preview.kind && <EngravingSelector {...engraving} />}
      </div>)}
    </div>
    {(value === "fingerprint" || value === "soundwave") && <>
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
