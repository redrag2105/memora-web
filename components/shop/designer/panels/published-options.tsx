import { buttonVariants } from "@/components/ui/button";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";


import { StudioBenefitPreview } from "../studio-benefit-preview";
import { benefitPreviewGrid, DigitalMemoryBenefit } from "@/components/collection/product/digital-memory-benefit";
import { StudioKeepsake, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { EngravingSelection, type EngravingOption } from "@/components/collection/product/engraving-controls";

const serviceByOption = { none: "NONE", fingerprint: "FINGERPRINT", soundwave: "SOUNDWAVE" } as const;

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, legacyCare, retryPrices, engraving, setupStatus }: {
  value?: BioOption;
  allowed: BioOption[];
  prices: Partial<Record<BioOption, string>>;
  onPackage: (value: BioOption, trigger: HTMLInputElement) => void;
  legacyCare?: string;
  retryPrices?: () => void;
  engraving?: EngravingOption["action"];
  setupStatus?: string;
}) {
  return <div className="space-y-3">
    <EngravingSelection single label="Personalization package" options={BIO_OPTIONS.filter(({ id }) => allowed.includes(id))
      .map(({ id }) => ({ service: serviceByOption[id], selected: value === id, description: prices[id] ?? "Price unavailable",
        setupStatus: value === id && setupStatus ? setupStatus
          : id === "fingerprint" ? "In-store capture after the first deposit" : "Sample preview · Record after the first deposit",
        action: value === id && id !== "none" ? engraving : undefined }))}
      onSelect={(service, _, trigger) => {
        const option = BIO_OPTIONS.find(({ id }) => serviceByOption[id] === service)?.id;
        if (option) onPackage(option, trigger);
      }} />
    {retryPrices && <button type="button" onClick={retryPrices} className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}>Retry package prices</button>}
    {legacyCare && <p className="text-sm text-shop-muted">Saved cart benefit · {legacyCare}</p>}
  </div>;
}

export function PublishedMemoryPanel({ value, onChange, keepsake, service, headingId, onDraftStatus }: {
  value: boolean; onChange: (value: boolean) => void; keepsake?: StudioKeepsakeContext; service: "FINGERPRINT" | "SOUNDWAVE";
  headingId?: string; onDraftStatus?: (label?: string) => void;
}) {
  return <div className="pt-3"><DigitalMemoryBenefit headingId={headingId} selected={value} onChange={onChange}
    after={keepsake && <StudioKeepsake selected={value} context={keepsake} services={[{ id: service, service }]} onDraftStatus={onDraftStatus} />}>
    <div className={benefitPreviewGrid}><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
  </DigitalMemoryBenefit></div>;
}
