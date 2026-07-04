"use client";

import Image from "next/image";
import { PROMO_MEMORY } from "../promo-content";

export function SectionMemory() {
  return (
    <section
      id="memory"
      className="section-memory bioring-surface-light relative overflow-hidden bioring-section-padding"
      aria-label="BioRing memory card"
    >
      <div className="bioring-luxury-grain" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_40%,color-mix(in_srgb,var(--color-ring-accent)_10%,transparent),transparent_58%)]"
        aria-hidden
      />

      <div className="bioring-container relative grid items-center gap-16 md:grid-cols-2 md:gap-24">
        <div className="promo-memory-col order-2 md:order-1">
          <header className="promo-section-head">
            <p className="promo-head-label bioring-label mb-5 text-ring-primary/50">
              {PROMO_MEMORY.label}
            </p>
            <h2 className="promo-head-title bioring-section-title max-w-[13ch] text-ring-primary">
              {PROMO_MEMORY.title}
            </h2>
            <div className="promo-head-line mt-7" />
          </header>
          <p className="mt-8 bioring-body-lg text-ring-primary/68">{PROMO_MEMORY.body}</p>

          <ul className="mt-12 flex flex-wrap gap-3">
            {PROMO_MEMORY.highlights.map((item) => (
              <li key={item}>
                <span className="promo-tag">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="promo-memory-col relative order-1 flex justify-center md:order-2">
          <div className="promo-memory-reveal bioring-luxury-vignette relative aspect-square w-[min(100%,400px)] overflow-hidden">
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
