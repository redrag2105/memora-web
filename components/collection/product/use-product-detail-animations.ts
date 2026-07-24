"use client";

import type { RefObject } from "react";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import {
  LANDING_SCRUB,
  landingScrollTrigger,
} from "@/components/landing/landing-scroll-config";
import { useLenis } from "@/components/landing/lenis-context";

/** Keep studies frames clear of the viewport bottom while scrubbing. */
const CLIP_BOTTOM_GAP = "7rem";

/**
 * Product dossier motion. Gallery uses scrubbed clipPath only after the
 * sticky WebGL stage has scrolled away (studies section).
 */
export function useProductDetailAnimations(
  rootRef: RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || !lenis) return;

      const stage = root.querySelector<HTMLElement>("[data-pdp-stage]");
      const dossierLines =
        root.querySelectorAll<HTMLElement>("[data-pdp-line]");
      const specRows = root.querySelectorAll<HTMLElement>("[data-pdp-spec]");
      const craftSteps = root.querySelectorAll<HTMLElement>("[data-pdp-craft]");
      const filmFrames = root.querySelectorAll<HTMLElement>("[data-pdp-film]");
      const navBlock = root.querySelector<HTMLElement>("[data-pdp-nav]");

      if (prefersReducedMotion()) {
        gsap.set(
          [...dossierLines, ...specRows, ...craftSteps, ...filmFrames, navBlock],
          { clearProps: "all" },
        );
        return;
      }

      // Never animate sticky stage transform/clip/opacity — causes WebGL flicker.
      if (stage) {
        gsap.set(stage, { clearProps: "transform,opacity,visibility,clipPath" });
      }

      gsap.set(dossierLines, { autoAlpha: 0, y: 22 });
      gsap.to(dossierLines, {
        autoAlpha: 1,
        y: 0,
        duration: 0.7,
        stagger: 0.05,
        delay: 0.12,
        ease: "power3.out",
      });

      if (specRows.length) {
        gsap.set(specRows, { autoAlpha: 0, y: 14 });
        gsap.to(specRows, {
          autoAlpha: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.04,
          ease: "power2.out",
          scrollTrigger: landingScrollTrigger({
            trigger: specRows[0],
            start: "top 88%",
            toggleActions: "play none none none",
          }),
        });
      }

      if (craftSteps.length) {
        gsap.set(craftSteps, { autoAlpha: 0, y: 20 });
        gsap.to(craftSteps, {
          autoAlpha: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: landingScrollTrigger({
            trigger: craftSteps[0],
            start: "top 86%",
            toggleActions: "play none none none",
          }),
        });
      }

      // Melt reveal top → bottom; finish while the frame still clears the bottom edge.
      filmFrames.forEach((frame) => {
        gsap.fromTo(
          frame,
          {
            clipPath: "inset(0% 0% 100% 0%)",
            y: 36,
          },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            y: 0,
            ease: "none",
            scrollTrigger: landingScrollTrigger({
              trigger: frame,
              start: `top bottom-=${CLIP_BOTTOM_GAP}`,
              end: `bottom bottom-=${CLIP_BOTTOM_GAP}`,
              scrub: LANDING_SCRUB.smooth,
            }),
          },
        );
      });

      if (navBlock) {
        gsap.set(navBlock, { autoAlpha: 0, y: 18 });
        gsap.to(navBlock, {
          autoAlpha: 1,
          y: 0,
          duration: 0.55,
          ease: "power2.out",
          scrollTrigger: landingScrollTrigger({
            trigger: navBlock,
            start: "top 90%",
            toggleActions: "play none none none",
          }),
        });
      }

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope: rootRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
