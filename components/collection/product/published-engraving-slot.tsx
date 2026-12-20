"use client";

import { useContext, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StudioOwnerContext } from "@/components/shop/designer/use-studio-owner";
import { parseStudioEngravingStyles, studioEngravingStyle, studioSampleResponse, type StudioEngravingStyle } from "@/lib/catalog/studio-engraving";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";

type SignaturePackage = Exclude<PublicRingPackage, "NONE">;
type StyleEditor = { options?: StudioEngravingStyle[]; selected?: string; apply: (code: string) => void };
const signatures = {
  FINGERPRINT: { name: "Fingerprint", kind: "fingerprint", image: "/showcase/atelier/mark-fingerprint.webp",
    status: "In-store capture after deposit",
    next: "After your first deposit, visit a MEMORA store that offers fingerprint capture during opening hours. No appointment is needed." },
  SOUNDWAVE: { name: "SoundWave", kind: "soundwave", image: "/showcase/atelier/mark-soundwave.webp",
    status: "Recording after deposit", next: "After your first deposit and consent, add a recording in your order’s Audio Studio." },
} as const;

export function PublishedEngravingSlot({ selected, service, editor }: {
  selected?: PublicRingPackage; service: SignaturePackage; editor?: StyleEditor;
}) {
  const studioSession = useContext(StudioOwnerContext);
  if (studioSession && (studioSession.checking || studioSession.failed || !studioSession.owner?.accountId)) return null;
  return selected === service ? <SignatureSample key={service} service={service} editor={editor} /> : null;
}

function SignatureSample({ service, editor }: { service: SignaturePackage; editor?: StyleEditor }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string>();
  const { kind, name, image, status, next } = signatures[service];
  const stylesUrl = `/api/engraving-examples/${kind}?view=styles`;
  const styleRead = useCatalogRequest(open && !editor?.options ? stylesUrl : undefined, undefined, 0, 120_000, undefined, true);
  const styleSet = parseStudioEngravingStyles(kind, styleRead.data);
  const options = editor?.options ?? styleSet?.options;
  const selectedStyle = options?.find(({ code }) => code === (draft ?? editor?.selected)) ?? studioEngravingStyle(styleSet) ?? options?.[0];
  const sampleUrl = selectedStyle ? `/api/engraving-examples/${kind}?sample=${encodeURIComponent(selectedStyle.code)}` : undefined;
  const sample = useCatalogRequest(open ? sampleUrl : undefined, undefined, 0, 120_000, undefined, true);
  const svg = studioSampleResponse.safeParse(sample.data).data?.sampleSvg;
  const artwork = svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : image;
  const sampleUnavailable = Boolean(sample.error || (sample.data !== undefined && !svg));
  const failed = sampleUnavailable || Boolean(styleRead.error || (styleRead.data !== undefined && !styleSet));

  return <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
    <span className="text-shop-muted">{status}</span>
    <Dialog open={open} onOpenChange={(value) => { setDraft(undefined); setOpen(value); }}>
      <DialogTrigger asChild><Button type="button" variant="customer-tertiary" size="customer" className="px-1">Preview signature</Button></DialogTrigger>
      <DialogContent appearance="luminous" layout="selection" className="max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto overscroll-contain motion-reduce:animate-none">
        <DialogTitle className="pr-9">{name} signature</DialogTitle>
        <DialogDescription>Illustrative sample. Your engraving will use the source you provide after deposit.</DialogDescription>
        <div className="grid min-h-28 place-items-center rounded-lg border border-ring-primary/10 bg-ring-background px-4 py-3">
          <Image unoptimized src={artwork} alt="" width={240} height={96} className="h-24 max-w-full object-contain" />
        </div>
        {options && <div role="group" aria-label={`${name} sample styles`} className="flex flex-wrap gap-2">
          {options.map(({ code, name: label }) => <Button type="button" variant="customer-secondary" size="customer" key={code}
            aria-pressed={selectedStyle?.code === code} className="aria-pressed:border-ring-primary aria-pressed:bg-ring-primary/8"
            onClick={() => setDraft(code)}>{label}</Button>)}
        </div>}
        {failed ? <div role="status" className="flex flex-wrap items-center gap-x-3 text-shop-muted">
          <span>The current sample is unavailable.</span>
          <Button type="button" size="customer" variant="customer-tertiary" onClick={sampleUnavailable ? sample.refresh : styleRead.refresh}>Retry sample</Button>
        </div> : (styleRead.loading || sample.loading) && <p role="status" className="text-shop-muted">Loading sample…</p>}
        <p className="text-sm leading-relaxed text-shop-muted">{next}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild><Button type="button" size="customer" variant="customer-secondary">{editor ? "Cancel" : "Done"}</Button></DialogClose>
          {editor && <DialogClose asChild><Button type="button" size="customer" variant="customer-primary"
            disabled={!selectedStyle || !svg || failed || selectedStyle.code === editor.selected}
            onClick={() => { if (selectedStyle) editor.apply(selectedStyle.code); }}>Use sample style</Button></DialogClose>}
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
