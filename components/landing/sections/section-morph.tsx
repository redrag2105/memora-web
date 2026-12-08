"use client";

import { useRef } from "react";
import Image from "next/image";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SectionStructuralGrid } from "../section-structural-grid";
import { useSectionMorphAnimations } from "../use-section-morph-animations";
import { MORPH_LAYOUT } from "../section-morph-grid";
import {
  MORPH_IMAGES,
  MORPH_SCROLL_HINT,
  MORPH_STORY_A,
  MORPH_STORY_B,
} from "../section-morph-content";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function SectionMorph() {
  const sectionRef = useRef<HTMLElement>(null);
  useSectionMorphAnimations(sectionRef);

  const {
    textColStart,
    textColSpan,
    textBColStart,
    textBColSpan,
    contentRowStart,
    contentRowSpan,
  } = MORPH_LAYOUT;

  const textGridCol = `${textColStart + 1} / span ${textColSpan}`;
  const textBGridCol = `${textBColStart + 1} / span ${textBColSpan}`;
  const contentGridRow = `${contentRowStart + 1} / span ${contentRowSpan}`;

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className={cn("section-morph relative w-full", tw.surfaceDark)}
      aria-label="Capabilities showcase"
    >
      <div className="section-morph-pin relative h-screen w-full overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-40 bg-[linear-gradient(to_bottom,var(--color-ring-secondary)_0%,color-mix(in_srgb,var(--color-ring-secondary)_72%,transparent)_45%,transparent_100%)]" />
        <div className="pointer-events-none absolute inset-x-[8%] top-[-4rem] z-40 h-32 bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,color-mix(in_srgb,var(--color-ring-accent)_8%,transparent),transparent_74%)] blur-2xl" />
        <SectionStructuralGrid className="z-50" />

        <div className="section-morph-stage relative z-10 grid h-full w-full grid-cols-12 grid-rows-12">
          <div
            className={cn(
              "morph-text-block morph-text-block-a pointer-events-none relative z-20 flex items-center px-6 md:px-10 lg:px-14",
              tw.motionLayer,
            )}
            style={{ gridColumn: textGridCol, gridRow: contentGridRow }}
          >
            <p className="morph-story-copy max-w-[25ch] font-serif text-[clamp(1.45rem,2.7vw,2.28rem)] leading-[1.28] font-normal tracking-normal text-txt-inverse/88">
              {MORPH_STORY_A}
            </p>
          </div>

          <div
            className={cn(
              "morph-text-block morph-text-block-b pointer-events-none relative z-20 flex items-center px-6 md:px-10 lg:px-14",
              tw.motionLayer,
            )}
            style={{ gridColumn: textBGridCol, gridRow: contentGridRow }}
          >
            <p className="morph-story-copy max-w-[25ch] font-serif text-[clamp(1.45rem,2.7vw,2.28rem)] leading-[1.28] font-normal tracking-normal text-txt-inverse/88">
              {MORPH_STORY_B}
            </p>
          </div>

          <div className="morph-clip-wrapper pointer-events-none absolute inset-0 z-10 transform-[translateZ(0)] will-change-[clip-path] backface-hidden">
            <div className="morph-clip-inner relative h-full w-full transform-[translateZ(0)] overflow-hidden backface-hidden">
              <div
                className={cn(
                  "morph-image-inner-a absolute inset-0",
                  tw.motionLayer,
                )}
              >
                <Image
                  src={MORPH_IMAGES.slide1}
                  alt="Designing a personalized ring in Ring Studio"
                  fill
                  className="object-cover"
                  loading="lazy"
                  sizes="58vw"
                  onLoad={() => ScrollTrigger.refresh()}
                />
              </div>

              <div
                className={cn(
                  "morph-image-inner-b absolute inset-0",
                  tw.motionLayer,
                )}
              >
                <Image
                  src={MORPH_IMAGES.slide2}
                  alt="Gold ring with fingerprint engraving"
                  fill
                  className="object-cover"
                  loading="lazy"
                  sizes="58vw"
                  onLoad={() => ScrollTrigger.refresh()}
                />
              </div>

              <div className="morph-master-layer pointer-events-none absolute inset-0 z-10">
                <div
                  className={cn(
                    "morph-master-inner absolute inset-0",
                    tw.motionLayer,
                  )}
                >
                  <Image
                    src={MORPH_IMAGES.slide3}
                    alt="Memora atelier moment"
                    fill
                    className="object-cover object-[center_calc(50%-15px)]"
                    loading="lazy"
                    sizes="100vw"
                    onLoad={() => ScrollTrigger.refresh()}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-50 px-12 pb-8 md:px-16">
          <div className="mb-3 flex items-center justify-between">
            <span className={cn(tw.label, "text-ring-accent/55")}>
              {MORPH_SCROLL_HINT}
            </span>
            <span className={tw.label}>
              <span className="morph-phase-current text-txt-inverse">01</span> /
              02
            </span>
          </div>
          <div className="h-px w-full overflow-hidden bg-ring-accent/10">
            <div className="morph-progress-fill h-full w-full origin-left scale-x-0 bg-ring-accent/70 will-change-transform" />
          </div>
        </div>
      </div>
    </section>
  );
}
