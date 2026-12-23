import { buttonVariants } from "@/components/ui/button";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";


import type { EngravingExampleKind } from "@/lib/engraving-examples";
import { StudioBenefitPreview } from "../studio-benefit-preview";
import { benefitPreviewGrid, DigitalMemoryBenefit } from "@/components/collection/product/digital-memory-benefit";
import { StudioKeepsake, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { AudioLines, CircleSlash, Fingerprint } from "lucide-react";
import { PublishedEngravingSlot } from "@/components/collection/product/published-engraving-slot";

const packageIcons = { none: CircleSlash, fingerprint: Fingerprint, soundwave: AudioLines };

type EngravingSelectorProps = {
  kind: EngravingExampleKind;
  setup: (trigger: HTMLElement) => void;
};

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
    {engraving && <PublishedEngravingSlot selected={value === "fingerprint" ? "FINGERPRINT" : value === "soundwave" ? "SOUNDWAVE" : undefined}
      service={engraving.kind === "fingerprint" ? "FINGERPRINT" : "SOUNDWAVE"}
        onSetup={engraving.setup} />}
    {legacyCare && <p className="text-sm text-shop-muted">Saved cart benefit · {legacyCare}</p>}
  </div>;
}

export function PublishedMemoryPanel({ value, onChange, keepsake, service }: {
  value: boolean; onChange: (value: boolean) => void; keepsake?: StudioKeepsakeContext; service: "FINGERPRINT" | "SOUNDWAVE";
}) {
  return <div className="pt-4"><DigitalMemoryBenefit selected={value} onChange={onChange} editorial
    after={keepsake && <StudioKeepsake selected={value} context={keepsake} services={[{ id: service, service }]} />}>
    <div className={benefitPreviewGrid}><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
  </DigitalMemoryBenefit></div>;
}
