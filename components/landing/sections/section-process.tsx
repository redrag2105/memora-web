"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PROMO_JOURNEY, PROMO_STEPS } from "../promo-content";
import { BiometricTouchPanel } from "./biometric-touch-panel";
import { useSectionProcessAnimations } from "../use-section-process-animations";
import { useJourneyCursorPreview, JOURNEY_CURSOR_PLACEHOLDER } from "../hooks/use-journey-cursor-preview";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const luxuryFrame =
  "rounded-[20px] border border-ring-accent/28 shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ring-accent)_8%,transparent)_inset,0_28px_72px_color-mix(in_srgb,var(--color-ring-secondary)_42%,transparent)]";

export function SectionProcess() {
  const sectionRef = useRef<HTMLElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useSectionProcessAnimations(sectionRef);
  useJourneyCursorPreview(sectionRef, previewRef, imageRef, mounted);

  const previewPortal =
    mounted && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={previewRef}
            className="promo-journey-cursor-preview pointer-events-none fixed top-0 left-0 z-[9999] origin-top-left will-change-[left,top,transform,opacity] drop-shadow-[0_24px_48px_rgba(0,0,0,0.42)] max-md:hidden"
            aria-hidden
          >
            <div
              className={cn(
                "promo-journey-cursor-preview-inner relative overflow-hidden backface-hidden origin-center will-change-[transform,opacity]",
                luxuryFrame,
              )}
            >
              <div
                className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(165deg,color-mix(in_srgb,var(--color-ring-secondary)_35%,transparent)_0%,transparent_42%,color-mix(in_srgb,var(--color-ring-secondary)_25%,transparent)_100%)]"
                aria-hidden
              />
              <div className="relative aspect-[4/3] w-[min(42vw,19rem)] lg:w-[min(36vw,21rem)] min-w-[17rem]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imageRef}
                  src={JOURNEY_CURSOR_PLACEHOLDER}
                  alt=""
                  decoding="async"
                  fetchPriority="low"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <section
      ref={sectionRef}
      id="journey"
      className={cn("section-process relative", tw.surfaceDark, tw.sectionPadding)}
      aria-label="BioRing O2O journey"
    >
      <div className={cn(tw.container, "relative")}>
        <header className="promo-journey-head promo-section-head mb-14 md:mb-20">
          <p
            className={cn(
              "promo-head-label mb-4 inline-flex items-center gap-4 before:block before:h-px before:w-10 before:bg-linear-to-r before:from-transparent before:to-ring-accent/55",
              tw.label,
            )}
          >
            {PROMO_JOURNEY.label}
          </p>
          <h2
            className={cn(
              "promo-head-title max-w-[14ch] text-txt-inverse",
              tw.sectionTitle,
            )}
          >
            {PROMO_JOURNEY.title}{" "}
            <em className={tw.titleAccent}>{PROMO_JOURNEY.titleAccent}</em>
          </h2>
          <div className={cn("promo-head-line mt-6", tw.headLine)} />
        </header>

        <div className="promo-journey-body">
          <BiometricTouchPanel />

          <div className="promo-journey-track relative">
            <ol className="space-y-10 md:space-y-12">
              {PROMO_STEPS.map((step) => (
                <li
                  key={step.id}
                  data-journey-image={step.image}
                  data-journey-image-alt={step.title}
                  className="promo-step group relative md:pr-[22rem] lg:pr-[24rem]"
                  tabIndex={0}
                >
                  <div className="promo-step-copy max-w-xl will-change-[transform,opacity] md:max-w-2xl">
                    <div className="promo-step-copy-head flex items-center gap-3">
                      <span
                        className="promo-step-index inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ring-accent/35 bg-ring-secondary/80 font-serif text-[10px] tracking-widest text-ring-accent will-change-transform md:h-8 md:w-8 md:text-[11px]"
                        aria-hidden
                      >
                        {step.id}
                      </span>
                      <span className={cn(tw.label, "text-ring-accent/45")}>
                        {PROMO_JOURNEY.stepLabel} {step.id}
                      </span>
                    </div>
                    <h3 className="mt-2.5 font-serif text-[clamp(1.625rem,2.8vw,2.125rem)] font-medium leading-[1.15] tracking-[-0.02em] text-txt-inverse transition-colors duration-500">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 font-sans text-base font-light leading-[1.75] tracking-[0.01em] text-txt-muted">
                      {step.body}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "promo-step-visual relative mt-6 overflow-hidden will-change-[clip-path,transform,opacity] md:hidden",
                      luxuryFrame,
                    )}
                  >
                    <div className="relative aspect-[4/3]">
                      <div className="promo-step-img-inner absolute inset-[-8%] will-change-transform">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={step.image}
                          alt={step.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {previewPortal}
    </section>
  );
}
