"use client";

import Link from "next/link";
import { PROMO_CTA } from "../promo-content";
import { tw } from "@/lib/ui/bioring-tw";

export function SectionCta() {
  return (
    <section
      id="atelier"
      className={`section-cta relative overflow-hidden ${tw.surfaceDark} ${tw.sectionPadding}`}
      aria-label="BioRing call to action"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_110%,color-mix(in_srgb,var(--color-ring-accent)_16%,transparent),transparent)]"
        aria-hidden
      />

      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <div className="relative mx-auto mb-12 flex items-center justify-center">
          <div className="absolute -inset-1.5 rounded-full border border-ring-accent/20" />
          <div className="flex h-22 w-22 items-center justify-center rounded-full border border-ring-accent/40 bg-[color-mix(in_srgb,var(--color-ring-primary)_35%,var(--color-ring-secondary))] shadow-[0_0_48px_color-mix(in_srgb,var(--color-ring-accent)_12%,transparent)] md:h-26 md:w-26">
            <span className="font-serif text-[1.35rem] tracking-[0.35em] text-ring-accent md:text-[1.5rem]">
              BR
            </span>
          </div>
        </div>

        <p className={`${tw.label} mb-5`}>{PROMO_CTA.label}</p>
        <h2 className={`${tw.sectionTitle} text-txt-inverse`}>
          {PROMO_CTA.title}
        </h2>
        <p className={`mx-auto mt-7 max-w-xl ${tw.bodyLg} text-txt-muted`}>
          {PROMO_CTA.body}
        </p>

        <div className="mt-12 flex flex-col items-center justify-center gap-5 sm:flex-row">
          <Link
            href="/studio"
            className={`${tw.btnPrimary} inline-flex min-w-[220px] items-center justify-center px-10 py-4`}
          >
            {PROMO_CTA.primary}
          </Link>
          <a
            href="#contact"
            className={`${tw.btnOutline} inline-flex min-w-[220px] items-center justify-center px-10 py-4`}
          >
            {PROMO_CTA.secondary}
          </a>
        </div>
      </div>
    </section>
  );
}
