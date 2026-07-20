"use client";

import Image from "next/image";
import { PROMO_MEMORY } from "../promo-content";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export function SectionMemory() {
  return (
    <section
      id="memory"
      className={cn(
        "section-memory relative overflow-hidden",
        tw.surfaceLight,
        tw.sectionPadding,
      )}
      aria-label="BioRing memory card"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_40%,color-mix(in_srgb,var(--color-ring-accent)_10%,transparent),transparent_58%)]"
        aria-hidden
      />

      <div
        className={cn(
          tw.container,
          "relative grid items-center gap-16 md:grid-cols-2 md:gap-24",
        )}
      >
        <div className="promo-memory-col order-2 md:order-1">
          <header className="promo-section-head">
            <p
              className={cn(
                "promo-head-label mb-5 inline-flex items-center gap-4 text-ring-primary/50 before:block before:h-px before:w-10 before:bg-linear-to-r before:from-transparent before:to-ring-accent/55",
                tw.label,
              )}
            >
              {PROMO_MEMORY.label}
            </p>
            <h2
              className={cn(
                "promo-head-title max-w-[13ch] text-ring-primary",
                tw.sectionTitle,
              )}
            >
              {PROMO_MEMORY.title}
            </h2>
            <div className={cn("promo-head-line mt-7", tw.headLine)} />
          </header>
          <p className={cn("mt-8 text-ring-primary/68", tw.bodyLg)}>
            {PROMO_MEMORY.body}
          </p>

          <ul className="mt-12 flex flex-wrap gap-3">
            {PROMO_MEMORY.highlights.map((item) => (
              <li key={item}>
                <span className="inline-block rounded-full border border-ring-accent/22 bg-[color-mix(in_srgb,var(--color-ring-background-warm)_60%,transparent)] px-[1.1rem] py-[0.55rem] font-sans text-[9px] font-normal tracking-[0.28em] text-ring-primary/58 uppercase transition-[border-color,color] duration-400 hover:border-ring-accent/45 hover:text-ring-primary">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="promo-memory-col relative order-1 flex justify-center md:order-2">
          <div className="promo-memory-reveal relative aspect-square w-[min(100%,400px)] overflow-hidden rounded-full shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ring-accent)_25%,transparent),0_32px_80px_color-mix(in_srgb,var(--color-ring-primary)_12%,transparent)] transform-[translateZ(0)]">
            <div
              className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(165deg,color-mix(in_srgb,var(--color-ring-secondary)_35%,transparent)_0%,transparent_42%,color-mix(in_srgb,var(--color-ring-secondary)_25%,transparent)_100%)]"
              aria-hidden
            />
            <div className="promo-memory-img-inner absolute inset-[-10%]">
              <Image
                src={PROMO_MEMORY.image}
                alt="BioRing memory card"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 90vw, 400px"
              />
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-0 m-auto aspect-square w-[min(100%,400px)] rounded-full border border-dashed border-ring-accent/20"
            aria-hidden
          />
        </div>
      </div>
    </section>
  );
}
