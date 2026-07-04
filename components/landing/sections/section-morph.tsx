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
      className="section-morph bioring-surface-dark relative w-full"
      aria-label="Capabilities showcase"
    >
      <div className="section-morph-pin relative h-screen w-full overflow-hidden">
        <SectionStructuralGrid className="z-50" />

        <div className="section-morph-stage relative z-10 grid h-full w-full grid-cols-12 grid-rows-12">
          <div
            className="morph-text-block morph-text-block-a bioring-motion-layer pointer-events-none relative z-20 flex items-center px-6 md:px-10 lg:px-14"
            style={{ gridColumn: textGridCol, gridRow: contentGridRow }}
          >
            <p className="morph-story-copy max-w-[32ch]">{MORPH_STORY_A}</p>
          </div>

          <div
            className="morph-text-block morph-text-block-b bioring-motion-layer pointer-events-none relative z-20 flex items-center px-6 md:px-10 lg:px-14"
            style={{ gridColumn: textBGridCol, gridRow: contentGridRow }}
          >
            <p className="morph-story-copy max-w-[32ch]">{MORPH_STORY_B}</p>
          </div>

          <div className="morph-clip-wrapper pointer-events-none absolute inset-0 z-10">
            <div className="morph-clip-inner relative h-full w-full overflow-hidden">
              <div className="morph-image-inner-a bioring-motion-layer absolute inset-0">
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

              <div className="morph-image-inner-b bioring-motion-layer absolute inset-0">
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
                <div className="morph-master-inner bioring-motion-layer absolute inset-0">
                  <Image
                    src={MORPH_IMAGES.slide3}
                    alt="BioRing atelier moment"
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
            <span className="bioring-label text-ring-accent/55">{MORPH_SCROLL_HINT}</span>
            <span className="bioring-label">
              <span className="morph-phase-current text-txt-inverse">01</span> / 02
            </span>
          </div>
          <div className="bioring-border h-px w-full overflow-hidden bg-ring-accent/10">
            <div className="morph-progress-fill h-full w-full origin-left scale-x-0 bg-ring-accent/70 will-change-transform" />
          </div>
        </div>
      </div>
    </section>
  );
}
