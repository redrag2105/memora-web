"use client";

import { PROMO_CTA } from "../promo-content";

export function SectionCta() {
  return (
    <section
      id="atelier"
      className="section-cta bioring-surface-dark relative overflow-hidden bioring-section-padding"
      aria-label="BioRing call to action"
    >
      <div className="bioring-luxury-grain" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_110%,color-mix(in_srgb,var(--color-ring-accent)_16%,transparent),transparent)]"
        aria-hidden
      />

      <div className="promo-cta-inner relative z-10 mx-auto max-w-3xl text-center">
        <div className="promo-cta-emblem mx-auto mb-12">
          <div className="promo-cta-emblem-ring flex items-center justify-center">
            <span className="font-serif text-[1.35rem] tracking-[0.35em] text-ring-accent md:text-[1.5rem]">
              BR
            </span>
          </div>
        </div>

        <p className="promo-head-label bioring-label mb-5">{PROMO_CTA.label}</p>
        <h2 className="bioring-section-title text-txt-inverse">
          {PROMO_CTA.title}
        </h2>
        <p className="mx-auto mt-7 max-w-xl bioring-body-lg text-txt-muted">
          {PROMO_CTA.body}
        </p>

        <div className="mt-12 flex flex-col items-center justify-center gap-5 sm:flex-row">
          <a
            href="#capabilities"
            className="promo-btn-primary inline-flex min-w-[220px] items-center justify-center px-10 py-4"
          >
            {PROMO_CTA.primary}
          </a>
          <a
            href="#contact"
            className="promo-btn-outline inline-flex min-w-[220px] items-center justify-center px-10 py-4"
          >
            {PROMO_CTA.secondary}
          </a>
        </div>
      </div>
    </section>
  );
}
