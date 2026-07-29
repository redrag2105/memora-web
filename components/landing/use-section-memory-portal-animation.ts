"use client";

import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap-setup";
import { landingScrollTrigger } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";

const STORY_SCROLL_START = 1.18;
const STORY_SCROLL_DURATION = 2.65;
const STORY_CARD_MIN_SCALE = 0.26;
const STORY_CARD_HOLD = 0.48;
const STORY_FUTURE_STACK_SCALE = 0.11;

export function useSectionMemoryPortalAnimation(
  sectionRef: RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const visual = section.querySelector<HTMLElement>(
        ".memory-portal-visual",
      );
      const core = section.querySelector<HTMLElement>(".memory-portal-core");
      const ring = section.querySelector<HTMLElement>(".memory-portal-ring");
      const aura = section.querySelector<HTMLElement>(".memory-ring-aura");
      const text = section.querySelector<HTMLElement>(".memory-portal-text");
      const textTrack = section.querySelector<HTMLElement>(
        ".memory-portal-text-track",
      );
      const processEcho = section.querySelector<HTMLElement>(
        ".memory-process-echo",
      );
      const whiteWash =
        section.querySelector<HTMLElement>(".memory-white-wash");
      const exitGlow = section.querySelector<HTMLElement>(".memory-exit-glow");
      const storyStage =
        section.querySelector<HTMLElement>(".memory-story-stage");
      const storyTrack =
        section.querySelector<HTMLElement>(".memory-story-track");
      const storyCards = gsap.utils.toArray<HTMLElement>(
        ".memory-story-card",
        section,
      );
      const storyShells = gsap.utils.toArray<HTMLElement>(
        ".memory-card-shell",
        section,
      );
      const storyMedia = gsap.utils.toArray<HTMLElement>(
        ".memory-card-media img",
        section,
      );
      const storyTitles = gsap.utils.toArray<HTMLElement>(
        ".memory-card-title",
        section,
      );
      const storyMeta = gsap.utils.toArray<HTMLElement>(
        ".memory-card-meta",
        section,
      );
      const nullableTargets = [
        visual,
        core,
        ring,
        aura,
        text,
        textTrack,
        processEcho,
        whiteWash,
        exitGlow,
        storyStage,
        storyTrack,
        ...storyCards,
        ...storyShells,
        ...storyMedia,
        ...storyTitles,
        ...storyMeta,
      ].filter(Boolean);

      if (!visual || !core || !ring || !text || !textTrack) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(nullableTargets, { clearProps: "all" });
        gsap.set(core, { opacity: 1 });
        gsap.set(text, { opacity: 1 });
        gsap.set(storyStage, { autoAlpha: 1, pointerEvents: "auto" });
        gsap.set(storyTrack, { x: 0 });
        gsap.set(storyCards, { autoAlpha: 1, scaleX: 1, x: 0 });
        gsap.set(storyShells, { scaleX: 1 });
        section.classList.add("memory-story-ready");
        return () => section.classList.remove("memory-story-ready");
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(visual, {
          scale: 0.78,
          rotationX: 0,
          z: 0,
          transformOrigin: "50% 50%",
        });
        gsap.set(core, {
          autoAlpha: 0,
          scale: 0.86,
          transformOrigin: "50% 50%",
        });
        gsap.set(ring, {
          scale: 1,
          rotation: 0,
          filter: "drop-shadow(0 34px 70px rgba(0,0,0,0.42))",
          transformOrigin: "50% 50%",
        });
        gsap.set(aura, { autoAlpha: 0, scale: 0.72 });
        gsap.set(text, { autoAlpha: 0 });
        gsap.set(textTrack, { xPercent: 48 });
        gsap.set(whiteWash, { autoAlpha: 0 });
        gsap.set(exitGlow, { autoAlpha: 0 });
        gsap.set(storyStage, {
          autoAlpha: 0,
          pointerEvents: "none",
          scale: 1.018,
        });
        gsap.set(storyTrack, { x: 0 });
        gsap.set(storyCards, {
          autoAlpha: 0,
          x: 0,
          scaleX: 0.26,
          transformOrigin: "0% 50%",
        });
        gsap.set(storyShells, {
          scaleX: 1 / 0.26,
          transformOrigin: "0% 50%",
        });
        gsap.set(storyMedia, { scale: 1.12 });
        gsap.set(storyTitles, { yPercent: 32, autoAlpha: 0 });
        gsap.set(storyMeta, { y: 18, autoAlpha: 0 });

        let viewportWidth = window.innerWidth || 1;

        const cardXSetters = storyCards.map((card) =>
          gsap.quickSetter(card, "x", "px"),
        );
        const cardScaleSetters = storyCards.map((card) =>
          gsap.quickSetter(card, "scaleX"),
        );
        const shellScaleSetters = storyShells.map((shell) =>
          gsap.quickSetter(shell, "scaleX"),
        );
        const mediaScaleSetters = storyMedia.map((media) =>
          gsap.quickSetter(media, "scale"),
        );
        const mediaXSetters = storyMedia.map((media) =>
          gsap.quickSetter(media, "xPercent"),
        );
        const cardAlphaSetters = storyCards.map((card) =>
          gsap.quickSetter(card, "autoAlpha"),
        );
        const cardZSetters = storyCards.map((card) =>
          gsap.quickSetter(card, "zIndex"),
        );
        const cardState = storyCards.map(() => ({
          alpha: Number.NaN,
          scale: Number.NaN,
          x: Number.NaN,
        }));

        const refreshStoryMetrics = () => {
          viewportWidth = window.innerWidth || 1;
        };

        const getStoryProgress = (timelineTime: number) =>
          gsap.utils.clamp(
            0,
            1,
            (timelineTime - STORY_SCROLL_START) / STORY_SCROLL_DURATION,
          );

        const applyCardExpansion = (timelineTime = 0) => {
          const progress = getStoryProgress(timelineTime);
          const maxIndex = Math.max(0, storyCards.length - 1);
          const slide = progress * maxIndex;
          const activeIndex = Math.min(Math.floor(slide), maxIndex);
          const segmentProgress = activeIndex === maxIndex
            ? 0
            : slide - activeIndex;
          const rawTransition = gsap.utils.clamp(
            0,
            1,
            (segmentProgress - STORY_CARD_HOLD) / (1 - STORY_CARD_HOLD),
          );
          const transitionProgress =
            rawTransition * rawTransition * (3 - 2 * rawTransition);

          storyCards.forEach((_card, index) => {
            const distanceFromActive = index - activeIndex;
            let x = viewportWidth;
            let widthScale = 1;
            let alpha = 1;

            if (distanceFromActive < 0) {
              x = -viewportWidth;
              alpha = 0;
            } else if (distanceFromActive === 0) {
              x = activeIndex === maxIndex
                ? 0
                : -transitionProgress * viewportWidth;
              widthScale = 1;
            } else if (distanceFromActive === 1) {
              widthScale =
                STORY_CARD_MIN_SCALE +
                (1 - STORY_CARD_MIN_SCALE) * transitionProgress;
              x =
                viewportWidth -
                viewportWidth * widthScale;
            } else {
              const futureIndex = Math.min(distanceFromActive - 2, 3);
              widthScale = STORY_CARD_MIN_SCALE;
              x =
                viewportWidth * (1 - STORY_CARD_MIN_SCALE) +
                futureIndex * viewportWidth * STORY_FUTURE_STACK_SCALE;
              alpha = x < viewportWidth ? 0.96 : 0;
            }

            const state = cardState[index];
            if (!state) return;
            if (alpha === 0 && state.alpha === 0) return;

            if (Math.abs(state.x - x) > 0.25 || Number.isNaN(state.x)) {
              cardXSetters[index]?.(x);
              state.x = x;
            }
            if (
              Math.abs(state.scale - widthScale) > 0.001 ||
              Number.isNaN(state.scale)
            ) {
              cardScaleSetters[index]?.(widthScale);
              shellScaleSetters[index]?.(1 / widthScale);
              mediaScaleSetters[index]?.(1 + (1 - widthScale) * 0.12);
              mediaXSetters[index]?.((1 - widthScale) * -7);
              state.scale = widthScale;
            }
            if (state.alpha !== alpha) {
              cardAlphaSetters[index]?.(alpha);
              state.alpha = alpha;
            }
            cardZSetters[index]?.(100 + index);
          });
        };

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: landingScrollTrigger({
            trigger: section,
            start: "top top",
            end: () => `+=${window.innerHeight * 4.1}`,
            scrub: 0.72,
            refreshPriority: -3,
            onRefresh: () => {
              refreshStoryMetrics();
              applyCardExpansion();
            },
            onLeaveBack: () => {
              section.classList.remove("memory-story-ready");
            },
          }),
        });

        timeline
          .to(visual, { scale: 1.02, duration: 0.2 }, 0)
          .to(aura, { autoAlpha: 1, scale: 1.14, duration: 0.22 }, 0.06)
          .to(ring, { rotation: 360, duration: 0.72 }, 0.06)
          .to(core, { autoAlpha: 1, scale: 1, duration: 0.16 }, 0.2)
          .to(visual, { scale: 1.72, z: 130, duration: 0.54 }, 0.18)
          .to(text, { autoAlpha: 1, duration: 0.08 }, 0.26)
          .to(textTrack, { xPercent: -66, duration: 0.5 }, 0.26)
          .to(text, { autoAlpha: 0, duration: 0.08 }, 0.7)
          .to(visual, { scale: 5.9, z: 340, duration: 0.22 }, 0.72)
          .to(core, { scale: 1.14, duration: 0.18 }, 0.74)
          .to(whiteWash, { autoAlpha: 1, duration: 0.16 }, 0.74)
          .to(processEcho, { autoAlpha: 0, duration: 0.16 }, 0.76)
          .to(exitGlow, { autoAlpha: 1, duration: 0.16 }, 0.76)
          .to(ring, { autoAlpha: 0, duration: 0.12 }, 0.78)
          .to(storyStage, { autoAlpha: 1, scale: 1, duration: 0.22 }, 0.8)
          .set(storyCards, { autoAlpha: 1 }, 0.84)
          .to(
            storyTitles,
            {
              yPercent: 0,
              autoAlpha: 1,
              duration: 0.42,
              ease: "power3.out",
              stagger: 0.06,
            },
            0.98,
          )
          .to(
            storyMeta,
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.38,
              ease: "power2.out",
              stagger: 0.035,
            },
            1.02,
          )
          .set(storyStage, { pointerEvents: "auto" }, 1.08)
          .to(
            {},
            {
              duration: STORY_SCROLL_DURATION,
              ease: "none",
            },
            STORY_SCROLL_START,
          );

        timeline.eventCallback("onUpdate", () => {
          section.classList.toggle(
            "memory-story-ready",
            timeline.progress() >= 0.33,
          );
          applyCardExpansion(timeline.time());
        });

        requestAnimationFrame(() => {
          refreshStoryMetrics();
          applyCardExpansion(timeline.time());
          ScrollTrigger.refresh();
        });

      });

      return () => {
        section.classList.remove("memory-story-ready");
        mm.revert();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
