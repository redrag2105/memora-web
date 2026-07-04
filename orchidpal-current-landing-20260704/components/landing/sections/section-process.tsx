"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PROMO_JOURNEY, PROMO_STEPS } from "../promo-content";
import { BiometricTouchPanel } from "./biometric-touch-panel";
import { useSectionProcessAnimations } from "../use-section-process-animations";
import { useJourneyCursorPreview, JOURNEY_CURSOR_PLACEHOLDER } from "../hooks/use-journey-cursor-preview";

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
            className="promo-journey-cursor-preview pointer-events-none fixed top-0 left-0 z-[9999] max-md:hidden"
            aria-hidden
          >
            <div className="promo-journey-cursor-preview-inner bioring-luxury-frame bioring-luxury-vignette overflow-hidden">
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
      className="section-process bioring-surface-dark relative bioring-section-padding"
      aria-label="BioRing O2O journey"
    >
      <div className="bioring-luxury-grain" aria-hidden />

      <div className="bioring-container relative">
        <header className="promo-journey-head promo-section-head mb-14 md:mb-20">
          <p className="promo-head-label bioring-label mb-4">{PROMO_JOURNEY.label}</p>
          <h2 className="promo-head-title bioring-section-title max-w-[14ch] text-txt-inverse">
            {PROMO_JOURNEY.title}{" "}
            <em className="bioring-title-accent">{PROMO_JOURNEY.titleAccent}</em>
          </h2>
          <div className="promo-head-line mt-6" />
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
                      <span className="bioring-label text-ring-accent/45">
                        {PROMO_JOURNEY.stepLabel} {step.id}
                      </span>
                    </div>
                    <h3 className="bioring-step-title mt-2.5 text-txt-inverse transition-colors duration-500">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 bioring-body text-txt-muted">{step.body}</p>
                  </div>

                  <div className="promo-step-visual bioring-luxury-frame relative mt-6 overflow-hidden will-change-[clip-path,transform,opacity] md:hidden">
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
