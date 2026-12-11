import { StudioOption, studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";
import { formatVND } from "@/lib/formatters";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import type { StudioEngravingPreview, StudioEngravingStyle } from "@/lib/catalog/studio-engraving";
import { StudioBenefitPreview } from "../studio-benefit-preview";

const priceRail = "max-w-[52%] shrink-0 text-right text-sm font-medium text-ring-primary tabular-nums wrap-anywhere";

type EngravingSelectorProps = {
  preview: StudioEngravingPreview;
  styles?: StudioEngravingStyle[];
  selected?: string;
  select: (code: string) => void;
  retry: () => void;
  useDefault?: () => void;
};

function EngravingSelector({ preview, styles, selected, select, retry, useDefault }: EngravingSelectorProps) {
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
      <p role="status">{preview.reason === "stored-style" ? "The saved preview style is unavailable. Choose another style."
        : preview.reason === "styles" ? "Engraving options unavailable." : "Engraving sample unavailable."}</p>
      <button type="button" className={utilityAction} onClick={useDefault ?? retry}>
        {useDefault ? "Use default preview style" : preview.reason === "styles" ? "Retry styles" : "Retry sample"}
      </button>
    </div>}
    <p className="text-xs leading-relaxed text-shop-muted">Sample preview only. Personalize after checkout.</p>
  </section>;
}

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, memory, onMemory, care, onCare, planFee,
  planLoading, planUnpriced, retryPlan, retryPrices, engraving }: {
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
  retryPrices?: () => void;
  engraving?: EngravingSelectorProps;
}) {
  return <div className="space-y-3">
    <div role="group" aria-label="Personalization package">
      {BIO_OPTIONS.filter(({ id }) => allowed.includes(id)).map(({ id, label }) => <div key={id}>
        <StudioOption selected={value === id} onSelect={() => onPackage(id)}>
          <span className="min-w-0 flex-1 wrap-anywhere">{id === "fingerprint" ? "Fingerprint" : label}</span>
          <span className={priceRail}>{prices[id] ?? "Price unavailable"}</span>
        </StudioOption>
        {id === engraving?.preview.kind && <EngravingSelector {...engraving} />}
      </div>)}
      {retryPrices && <button type="button" onClick={retryPrices} className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}>Retry package prices</button>}
    </div>
    {(value === "fingerprint" || value === "soundwave") && <>
      <section aria-label="Included benefits" className="border-b border-ring-primary/15 px-2 pb-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-ring-primary" checked={memory}
            onChange={(event) => onMemory(event.currentTarget.checked)} />
          <span className="min-w-0 flex-1 font-medium">Digital Memory and WebAR</span>
          <span className={priceRail}>Included</span>
        </label>
        <div className="flex flex-wrap gap-x-3 pl-7"><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
      </section>
    </>}
    <section aria-label="Optional care" className="px-2">
      <label className="flex min-h-11 items-center gap-3 text-sm has-[:enabled]:cursor-pointer">
        <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-ring-primary disabled:cursor-default" checked={care}
          disabled={!care && planFee === undefined} onChange={(event) => onCare(event.currentTarget.checked)} />
        <span className="min-w-0 flex-1 font-medium">{retailCarePlanLabel}</span>
        <span className={priceRail} role="status">{planFee !== undefined ? (planFee === 0 ? "Included" : `+${formatVND(planFee)}`)
          : planLoading ? "Loading price…" : planUnpriced ? "Price not published" : "Price unavailable"}</span>
      </label>
      <details className="pl-7 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium hover:text-shop-muted">Plan coverage</summary>
        <p className="pb-2 text-shop-muted">Up to two services per 12 months, starting after handover.</p>
      </details>
      {retryPlan && <button type="button" onClick={retryPlan} className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>Retry plan price</button>}
    </section>
  </div>;
}
