"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  landingScrollTrigger,
  LANDING_SCRUB,
} from "./landing-scroll-config";
import { useLenis } from "./lenis-context";
import {
  BIORING_EASE_OUT,
  BIORING_EASE_SCROLL,
  BIORING_DURATION,
} from "./bioring-motion";

gsap.registerPlugin(ScrollTrigger);

export function useBioringPromoAnimations(
  containerRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const root = containerRef.current;
      if (!root || !lenis) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(
          [
            ".promo-memory-col",
            ".promo-cta-inner",
            ".promo-section-head",
          ],
          { clearProps: "all", autoAlpha: 1, y: 0, scale: 1 },
        );
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".promo-section-head:not(.promo-journey-head)").forEach((head) => {
          const line = head.querySelector<HTMLElement>(".promo-head-line");
          const label = head.querySelector<HTMLElement>(".promo-head-label");
          const title = head.querySelector<HTMLElement>(".promo-head-title");

          const tl = gsap.timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: head,
              start: "top 82%",
              toggleActions: "play none none none",
            }),
          });

          if (label) {
            tl.fromTo(
              label,
              { autoAlpha: 0, y: 12 },
              { autoAlpha: 1, y: 0, duration: 0.7, ease: BIORING_EASE_OUT },
            );
          }
          if (title) {
            tl.fromTo(
              title,
              { autoAlpha: 0, y: 24 },
              {
                autoAlpha: 1,
                y: 0,
                duration: BIORING_DURATION.medium,
                ease: BIORING_EASE_OUT,
              },
              "-=0.35",
            );
          }
          if (line) {
            tl.fromTo(
              line,
              { scaleX: 0 },
              { scaleX: 1, duration: 1.1, ease: BIORING_EASE_SCROLL },
              "-=0.5",
            );
          }
        });

        const memorySection = root.querySelector<HTMLElement>(".section-memory");
        const memoryReveal = root.querySelector<HTMLElement>(".promo-memory-reveal");
        if (memorySection && memoryReveal) {
          gsap.fromTo(
            ".promo-memory-col",
            { autoAlpha: 0, y: 28 },
            {
              autoAlpha: 1,
              y: 0,
              duration: BIORING_DURATION.medium,
              ease: BIORING_EASE_OUT,
              stagger: 0.1,
              scrollTrigger: landingScrollTrigger({
                trigger: memorySection,
                start: "top 72%",
                toggleActions: "play none none none",
              }),
            },
          );

          gsap.fromTo(
            memoryReveal,
            { clipPath: "circle(0% at 50% 50%)" },
            {
              clipPath: "circle(75% at 50% 50%)",
              ease: "none",
              scrollTrigger: landingScrollTrigger({
                trigger: memorySection,
                start: "top 60%",
                end: "center center",
                scrub: LANDING_SCRUB.smooth,
              }),
            },
          );

          const memoryImg = memorySection.querySelector<HTMLElement>(".promo-memory-img-inner");
          if (memoryImg) {
            gsap.fromTo(
              memoryImg,
              { scale: 1.14, yPercent: -4, force3D: true },
              {
                scale: 1.02,
                yPercent: 4,
                ease: "none",
                scrollTrigger: landingScrollTrigger({
                  trigger: memorySection,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: LANDING_SCRUB.luxury,
                }),
              },
            );
          }
        }

        const cta = root.querySelector<HTMLElement>(".section-cta");
        if (cta) {
          gsap.fromTo(
            ".promo-cta-inner",
            { autoAlpha: 0, y: 36, force3D: true },
            {
              autoAlpha: 1,
              y: 0,
              duration: BIORING_DURATION.slow,
              ease: BIORING_EASE_OUT,
              scrollTrigger: landingScrollTrigger({
                trigger: cta,
                start: "top 78%",
                toggleActions: "play none none none",
              }),
            },
          );
        }
      });

      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
