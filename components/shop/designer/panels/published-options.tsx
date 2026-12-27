import { buttonVariants } from "@/components/ui/button";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";


import { StudioBenefitPreview } from "../studio-benefit-preview";
import { benefitPreviewGrid, DigitalMemoryBenefit } from "@/components/collection/product/digital-memory-benefit";
import { StudioKeepsake, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { EngravingSelection, type EngravingOption } from "@/components/collection/product/engraving-controls";
import { newDemoChoice } from "@/lib/catalog/signature-demo";
import type { StudioConfigurationSnapshot } from "@/lib/catalog/studio-draft";
import type { SignatureAtelierController } from "@/components/collection/product/use-signature-atelier";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { useState } from "react";

const serviceByOption = { none: "NONE", fingerprint: "FINGERPRINT", soundwave: "SOUNDWAVE" } as const;

export function PublishedPersonalizationPanel({ value, allowed, prices, onPackage, legacyCare, retryPrices, engraving, setupStatus, atelierCards, textEngraving }: {
  value?: BioOption;
  allowed: BioOption[];
  prices: Partial<Record<BioOption, string>>;
  onPackage: (value: BioOption, trigger: HTMLInputElement) => void;
  legacyCare?: string;
  retryPrices?: () => void;
  engraving?: EngravingOption["action"];
  setupStatus?: string;
  atelierCards?: boolean;
  textEngraving?: {
    value: StudioConfigurationSnapshot["textEngraving"];
    atelier: SignatureAtelierController;
    onSave: (value?: StudioConfigurationSnapshot["textEngraving"]) => void;
  };
}) {
  const [removeText, setRemoveText] = useState<{ after?: HTMLInputElement }>();
  function editText(trigger: HTMLElement) {
    const choice = newDemoChoice("TEXT");
    if (!textEngraving || choice.service !== "TEXT") return;
    textEngraving.atelier.open({ choice: { ...choice, ...textEngraving.value }, textForReview: true, commit: (draft) => {
      if (draft.service === "TEXT") textEngraving.onSave({ text: draft.text.trim().normalize("NFC"), font: draft.font });
    } }, trigger);
  }
  const options: EngravingOption[] = BIO_OPTIONS.filter(({ id }) => allowed.includes(id))
    .map(({ id }) => ({
      service: serviceByOption[id], selected: value === id && (id !== "none" || !textEngraving?.value),
      description: prices[id] ?? "Price unavailable",
      setupStatus: value === id && setupStatus ? setupStatus : id === "fingerprint" ? "In-store capture after the first deposit"
        : id === "soundwave" ? "Sample waveform · Record after the first deposit" : undefined,
      action: value === id && id !== "none" ? engraving : undefined,
    }));
  if (textEngraving) options.push({
    service: "TEXT", selected: Boolean(textEngraving.value), description: "Save your text and font on this device. Online checkout for this preset does not yet support text engraving.",
    action: textEngraving.value ? { label: "Edit", run: editText } : undefined,
  });
  return <div className="space-y-3">
    <EngravingSelection single={!textEngraving} studioList={atelierCards} label="Engraving services" options={options}
      studioNote={allowed.includes("fingerprint") && allowed.includes("soundwave")
        ? "Choose Fingerprint or SoundWave for this catalog ring." : undefined}
      onSelect={(service, chosen, trigger) => {
        if (service === "TEXT") {
          if (chosen) editText(trigger);
          else if (textEngraving?.value) setRemoveText({});
          return;
        }
        if (service === "NONE" && textEngraving?.value) { setRemoveText({ after: trigger }); return; }
        const option = BIO_OPTIONS.find(({ id }) => serviceByOption[id] === service)?.id;
        if (option && (chosen || !textEngraving)) onPackage(option, trigger);
        else if (!chosen && value === option && allowed.includes("none")) onPackage("none", trigger);
      }} />
    {textEngraving && <StandardConfirmation atelierMotion open={Boolean(removeText)}
      onOpenChange={(open) => { if (!open) setRemoveText(undefined); }} destructive
      title="Remove the saved text engraving?" description="The text and font will be removed from this design."
      cancelLabel="Keep text" confirmLabel="Remove text" onConfirm={() => {
        textEngraving.onSave(undefined);
        if (removeText?.after) onPackage("none", removeText.after);
      }} />}
    {retryPrices && <button type="button" onClick={retryPrices} className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}>Retry package prices</button>}
    {legacyCare && <p className="text-sm text-shop-muted">Saved cart benefit · {legacyCare}</p>}
  </div>;
}

export function PublishedMemoryPanel({ value, onChange, keepsake, service, headingId, onDraftStatus }: {
  value: boolean; onChange: (value: boolean) => void; keepsake?: StudioKeepsakeContext; service: "FINGERPRINT" | "SOUNDWAVE";
  headingId?: string; onDraftStatus?: (label?: string) => void;
}) {
  return <div className="pt-3"><DigitalMemoryBenefit noExtraCost headingId={headingId} selected={value} onChange={onChange}
    after={keepsake && <StudioKeepsake selected={value} context={keepsake} services={[{ id: service, service }]} onDraftStatus={onDraftStatus} />}>
    <div className={benefitPreviewGrid}><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
  </DigitalMemoryBenefit></div>;
}
