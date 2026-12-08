"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  MORPH_EXPAND_DUR,
  MORPH_MORPH_DUR,
  MORPH_PHASE,
  MORPH_TIMELINE_VH,
  morphClipEnd,
  morphClipFull,
  morphClipStart,
} from "./section-morph-grid";
import { landingScrollTrigger, LANDING_SCRUB } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";
import {
  MEMORA_EASE_IN,
  MEMORA_EASE_OUT,
  MEMORA_EASE_SCROLL,
} from "./memora-motion";

gsap.registerPlugin(ScrollTrigger);

const SCROLL_DISTANCE = () => `+=${window.innerHeight * MORPH_TIMELINE_VH}`;

export function useSectionMorphAnimations(
  sectionRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const clipStart = morphClipStart();
      const clipEnd = morphClipEnd();
      const clipFull = morphClipFull();

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const clipWrapper = section.querySelector<HTMLElement>(
          ".morph-clip-wrapper",
        );
        const imageA = section.querySelector<HTMLElement>(
          ".morph-image-inner-a",
        );
        const imageB = section.querySelector<HTMLElement>(
          ".morph-image-inner-b",
        );
        const master = section.querySelector<HTMLElement>(
          ".morph-master-layer",
        );
        const masterInner = section.querySelector<HTMLElement>(
          ".morph-master-inner",
        );
        const textA = section.querySelector<HTMLElement>(".morph-text-block-a");
        const textB = section.querySelector<HTMLElement>(".morph-text-block-b");

        if (clipWrapper) gsap.set(clipWrapper, { clipPath: clipFull });
        if (imageA) gsap.set(imageA, { autoAlpha: 0 });
        if (imageB) gsap.set(imageB, { autoAlpha: 0 });
        if (master) gsap.set(master, { autoAlpha: 1 });
        if (masterInner) gsap.set(masterInner, { scale: 1 });
        if (textA) gsap.set(textA, { autoAlpha: 0 });
        if (textB) gsap.set(textB, { autoAlpha: 0 });

        gsap.set(section.querySelector(".morph-progress-fill"), { scaleX: 1 });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const pinEl = section.querySelector<HTMLElement>(".section-morph-pin");
        const clipWrapper = section.querySelector<HTMLElement>(
          ".morph-clip-wrapper",
        );
        const imageA = section.querySelector<HTMLElement>(
          ".morph-image-inner-a",
        );
        const imageB = section.querySelector<HTMLElement>(
          ".morph-image-inner-b",
        );
        const masterLayer = section.querySelector<HTMLElement>(
          ".morph-master-layer",
        );
        const masterInner = section.querySelector<HTMLElement>(
          ".morph-master-inner",
        );
        const textBlockA = section.querySelector<HTMLElement>(
          ".morph-text-block-a",
        );
        const textBlockB = section.querySelector<HTMLElement>(
          ".morph-text-block-b",
        );
        const progressFill = section.querySelector<HTMLElement>(
          ".morph-progress-fill",
        );
        const phaseLabel = section.querySelector<HTMLElement>(
          ".morph-phase-current",
        );

        if (
          !pinEl ||
          !clipWrapper ||
          !imageA ||
          !imageB ||
          !masterLayer ||
          !masterInner ||
          !textBlockA ||
          !textBlockB
        ) {
          return;
        }

        gsap.set(clipWrapper, { clipPath: clipStart, force3D: true });
        gsap.set(imageA, { autoAlpha: 1, force3D: true });
        gsap.set(imageB, { autoAlpha: 0, force3D: true });
        gsap.set(textBlockA, { autoAlpha: 1, y: 0, visibility: "visible" });
        gsap.set(textBlockB, { autoAlpha: 0, y: 22, visibility: "hidden" });
        gsap.set(masterLayer, { autoAlpha: 0 });
        gsap.set(masterInner, { scale: 1.1, force3D: true });
        if (progressFill) gsap.set(progressFill, { scaleX: 0, force3D: true });

        const setProgress = progressFill
          ? (gsap.quickSetter(progressFill, "scaleX") as (v: number) => void)
          : null;

        const updatePhase = (progress: number) => {
          if (!phaseLabel) return;
          const t = progress * MORPH_TIMELINE_VH;
          phaseLabel.textContent = t < MORPH_PHASE.morphEnd ? "01" : "02";
        };

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: landingScrollTrigger({
            id: "morph-section",
            trigger: section,
            start: "top top",
            end: SCROLL_DISTANCE,
            pin: pinEl,
            pinSpacing: true,
            scrub: LANDING_SCRUB.tight,
            anticipatePin: 0,
            onUpdate: (self) => {
              if (setProgress) setProgress(self.progress);
              updatePhase(self.progress);
            },
          }),
        });

        const crossfadeStart = MORPH_MORPH_DUR * 0.38;
        const crossfadeDur = MORPH_MORPH_DUR * 0.55;
        const image2VisibleAt = crossfadeStart + crossfadeDur * 0.12;

        tl.to(
          clipWrapper,
          {
            clipPath: clipEnd,
            duration: MORPH_MORPH_DUR,
            ease: MEMORA_EASE_SCROLL,
          },
          0,
        );

        tl.to(
          textBlockA,
          {
            autoAlpha: 0,
            y: -16,
            duration: crossfadeDur * 0.32,
            ease: MEMORA_EASE_IN,
          },
          crossfadeStart,
        );

        tl.set(
          textBlockA,
          { autoAlpha: 0, visibility: "hidden" as const },
          image2VisibleAt,
        );

        tl.to(
          imageA,
          {
            autoAlpha: 0,
            duration: crossfadeDur * 0.5,
            ease: MEMORA_EASE_IN,
          },
          crossfadeStart,
        );

        tl.to(
          imageB,
          {
            autoAlpha: 1,
            duration: crossfadeDur * 0.62,
            ease: MEMORA_EASE_OUT,
          },
          image2VisibleAt,
        );

        tl.to(
          textBlockB,
          {
            autoAlpha: 1,
            y: 0,
            visibility: "visible" as const,
            duration: crossfadeDur * 0.55,
            ease: MEMORA_EASE_OUT,
          },
          image2VisibleAt,
        );

        tl.to(
          clipWrapper,
          {
            clipPath: clipFull,
            duration: MORPH_EXPAND_DUR,
            ease: MEMORA_EASE_SCROLL,
          },
          MORPH_PHASE.morphEnd,
        );

        tl.to(
          textBlockB,
          {
            autoAlpha: 0,
            y: -18,
            visibility: "hidden" as const,
            duration: MORPH_EXPAND_DUR * 0.32,
            ease: MEMORA_EASE_IN,
          },
          MORPH_PHASE.morphEnd,
        );

        tl.set(
          textBlockA,
          { autoAlpha: 0, visibility: "hidden" },
          MORPH_PHASE.morphEnd,
        );

        tl.to(
          masterLayer,
          {
            autoAlpha: 1,
            duration: MORPH_EXPAND_DUR,
            ease: MEMORA_EASE_SCROLL,
          },
          MORPH_PHASE.morphEnd,
        );

        tl.to(
          imageB,
          {
            autoAlpha: 0,
            duration: MORPH_EXPAND_DUR * 0.5,
            ease: MEMORA_EASE_IN,
          },
          MORPH_PHASE.morphEnd + MORPH_EXPAND_DUR * 0.18,
        );

        tl.to(
          masterInner,
          { scale: 1, duration: MORPH_EXPAND_DUR, ease: MEMORA_EASE_OUT },
          MORPH_PHASE.morphEnd,
        );

        const refresh = () => ScrollTrigger.refresh();

        section.querySelectorAll("img").forEach((img) => {
          if (img.complete) return;
          img.addEventListener("load", refresh, { once: true });
          img.addEventListener("error", refresh, { once: true });
        });

        updatePhase(0);
        requestAnimationFrame(refresh);
        window.setTimeout(refresh, 200);
      });

      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
