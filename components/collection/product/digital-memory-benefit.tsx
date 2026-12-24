"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { useId, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import { cn } from "@/lib/utils";

export const benefitPreviewGrid = "grid grid-cols-1 gap-2 min-[400px]:grid-cols-2";
const subscribeToHydration = () => () => undefined;

export function DigitalMemoryBenefit({ selected, onChange, children, variant = "expanded", editorial, after, included = false, headingId }: {
  selected: boolean; onChange: (value: boolean) => void; children: ReactNode; variant?: "compact" | "expanded" | "studio";
  editorial?: boolean; after?: ReactNode; included?: boolean; headingId?: string;
}) {
  const fallbackId = useId();
  const id = headingId ?? fallbackId;
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const studio = variant === "studio";
  return <section aria-labelledby={id} className={cn("grid gap-3 rounded-2xl border border-(--luminous-solid-gold)/45 bg-(--luminous-porcelain) text-(--luminous-ocean)",
    variant === "expanded" ? "p-4 sm:p-5" : "p-3")}>
    {studio ? <>
      <div className="flex items-center gap-3">
        <Image src={preview.memory.image} width={42} height={56} unoptimized alt="" className="rounded-md" />
        <div className="grow">
          <h3 id={id} className="text-base font-semibold">Digital Memory &amp; WebAR</h3>
          <p className="text-sm text-customer-muted">Pair a photo letter with your signature.{included && " Included at no extra cost."}</p>
        </div>
        <button type="button" role="switch" aria-labelledby={id} aria-checked={selected} disabled={!hydrated}
          onClick={() => onChange(!selected)} className="group grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-2">
          <span className="w-11 rounded-full bg-ring-primary/30 p-1 group-aria-checked:bg-ring-primary">
            <span className="block size-4 rounded-full bg-white transition-transform duration-200 group-aria-checked:translate-x-5 motion-reduce:transition-none" />
          </span>
        </button>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2">See examples</summary>
        {children}
      </details>
    </> : <>
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 id={id} className={editorial ? "font-serif text-2xl" : "text-base font-semibold [font-family:var(--luminous-sans)]"}>
        {editorial ? "A memory to keep." : "Digital Memory & WebAR"}</h3>
      <span aria-live="polite" className="text-xs font-semibold text-(--luminous-muted)">{selected ? "Selected" : "Optional"}{included && " · No extra cost"}</span>
    </div>
    {editorial && <p className="text-[.8125rem] text-customer-muted">Give your ring a story of its own.</p>}
    <button type="button" role="checkbox" aria-checked={selected} disabled={!hydrated} onClick={() => onChange(!selected)}
      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border-t border-ring-primary/12 px-1 pt-1 text-start text-sm font-semibold disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2">
      <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-sm border border-ring-primary/38",
        selected && "border-(--luminous-midnight) bg-(--luminous-midnight) text-white")}>
        {selected && <Check size={14} />}
      </span>
      Add Digital Memory &amp; WebAR
    </button>
    {children}
    </>}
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
  return <button type="button" aria-haspopup="dialog" {...props}
    className={cn("flex min-h-14 w-full min-w-0 items-center gap-2 rounded-lg border border-ring-primary/12 bg-white/65 p-2 text-left transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none", className)}>
    <Image src={image} width={35} height={42} unoptimized alt="" className="h-10 w-8 shrink-0 rounded object-cover" />
    <span className="min-w-0 grow text-sm font-semibold">{title}<span className="block text-xs font-medium leading-snug text-(--luminous-muted)">{action}</span></span>
  </button>;
}
