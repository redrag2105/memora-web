"use client";

import Image from "next/image";
import { useId, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export const benefitPreviewGrid = "grid grid-cols-2 gap-x-2";
const subscribeToHydration = () => () => undefined;

export function DigitalMemoryBenefit({ selected, onChange, children, after, noExtraCost = false, previewOnly = false, headingId }: {
  selected: boolean; onChange: (value: boolean) => void; children: ReactNode;
  after?: ReactNode; noExtraCost?: boolean; previewOnly?: boolean; headingId?: string;
}) {
  const fallbackId = useId();
  const id = headingId ?? fallbackId;
  const includeId = `${id}-include`;
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  return <section aria-labelledby={id} data-studio-memory-benefit=""
    className="grid min-w-0 gap-2 rounded-xl border border-(--luminous-solid-gold)/45 bg-[color-mix(in_srgb,var(--luminous-porcelain)_89%,var(--luminous-solid-gold))] p-3.5 text-(--luminous-ocean)">
    <header>
      <h3 id={id} tabIndex={-1} className="font-serif text-2xl leading-tight">A memory to keep.</h3>
      <p className="mt-0.5 text-[.8125rem] leading-relaxed text-(--luminous-muted)">{previewOnly
        ? "Keep a private letter draft on this device and explore how WebAR works."
        : "Pair a photo letter with your ring’s signature. Reveal it through WebAR."}</p>
    </header>
    {children}
    <label htmlFor={includeId} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-ring-primary/15 pt-1 text-sm font-semibold">
      <span>{previewOnly ? "Include Digital Memory in this preview" : "Include Digital Memory & WebAR"}
        {noExtraCost && <small className="block text-xs font-normal text-(--luminous-muted)">No extra cost</small>}
      </span>
      <Checkbox id={includeId} appearance="atelier" checked={selected} disabled={!hydrated}
        onCheckedChange={(checked) => onChange(checked === true)} />
    </label>
    {after}
  </section>;
}

const preview = {
  memory: { title: "Digital Memory", image: memoryKitThumbnail({ id: "sweet-ribbon", version: 1 }) },
  ar: { title: "WebAR", image: "/showcase/memory-lens/promo-poster.webp" },
};

export function BenefitPreviewButton({ kind, action, className, ...props }: ComponentProps<"button"> & {
  kind: keyof typeof preview; action: string;
}) {
  const { title, image } = preview[kind];
  return <button type="button" aria-haspopup="dialog" data-studio-memory-preview="" {...props}
    className={cn("flex min-h-12 w-full min-w-0 flex-wrap items-center gap-2 rounded-md px-1 py-1.5 text-left transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none", className)}>
    <Image src={image} width={36} height={46} unoptimized alt="" className="h-11 w-9 shrink-0 rounded-md object-cover" />
    <span className="min-w-0 text-xs font-semibold leading-snug">{title}
      <span className="mt-0.5 block font-normal text-(--luminous-muted)">{action}</span>
    </span>
  </button>;
}
