import { studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";


import type { StudioEngravingPreview, StudioEngravingStyle } from "@/lib/catalog/studio-engraving";
import { StudioBenefitPreview } from "../studio-benefit-preview";
import { AudioLines, CircleSlash, Fingerprint } from "lucide-react";

const priceRail = "max-w-[52%] shrink-0 text-right text-sm font-medium text-ring-primary tabular-nums wrap-anywhere";
const packageIcons = { none: CircleSlash, fingerprint: Fingerprint, soundwave: AudioLines };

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

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, legacyCare, retryPrices, engraving }: {
  value?: BioOption;
  allowed: BioOption[];
  prices: Partial<Record<BioOption, string>>;
  onPackage: (value: BioOption) => void;
  legacyCare?: string;
  retryPrices?: () => void;
  engraving?: EngravingSelectorProps;
}) {
  return <div className="space-y-3">
    <div role="group" aria-label="Personalization package" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-1.5">
      {BIO_OPTIONS.filter(({ id }) => allowed.includes(id)).map(({ id, label }) => {
        const Icon = packageIcons[id];
        return <button key={id} type="button" aria-pressed={value === id} onClick={() => onPackage(id)}
          className="grid min-h-18 content-center gap-1 rounded-xl border border-ring-primary/14 px-2.5 py-2 text-left transition-colors hover:border-ring-primary/45 aria-pressed:border-ring-primary/55 aria-pressed:bg-(--luminous-glacier) motion-reduce:transition-none">
          <Icon size={17} aria-hidden />
          <span className="text-sm font-semibold">{id === "none" ? "No engraving" : id === "fingerprint" ? "Fingerprint" : label}</span>
          <span className="text-xs text-shop-muted">{prices[id] ?? "Price unavailable"}</span>
        </button>;
      })}
    </div>
    {retryPrices && <button type="button" onClick={retryPrices} className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}>Retry package prices</button>}
    {engraving && value === engraving.preview.kind && <details className="rounded-lg border border-ring-primary/12 px-2">
      <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">Illustrative engraving styles</summary>
      <EngravingSelector {...engraving} />
    </details>}
    {legacyCare && <p className="text-sm text-shop-muted">Saved cart benefit · {legacyCare}</p>}
  </div>;
}

export function PublishedMemoryPanel({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return <section aria-labelledby="studio-digital-memory" className="py-6">
    <h3 id="studio-digital-memory" className="text-base font-bold">Digital Memory</h3>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-ring-primary" checked={value}
        onChange={(event) => onChange(event.currentTarget.checked)} />
      <span className="min-w-0 flex-1 font-medium">Include Digital Memory and WebAR</span><span className={priceRail}>Included</span>
    </label>
    <div className="flex flex-wrap gap-x-3 pl-7"><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
  </section>;
}
