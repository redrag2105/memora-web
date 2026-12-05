"use client";

import { useGSAP } from "@gsap/react";

import gsap from "gsap";

import { ScrollTrigger } from "gsap/ScrollTrigger";

import { landingScrollTrigger } from "./landing-scroll-config";

import { MEMORA_EASE_OUT } from "./memora-motion";

gsap.registerPlugin(ScrollTrigger);

/** Landing-level motion hooks — hero handled by OccupiedHero */

export function useCipherAnimations(
  containerRef: React.RefObject<HTMLDivElement | null>,
) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".memora-reveal", { opacity: 1, y: 0, clearProps: "all" });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".memora-reveal").forEach((el) => {
          gsap.fromTo(
            el,

            { autoAlpha: 0, y: 28 },

            {
              autoAlpha: 1,

              y: 0,

              duration: 1.2,

              ease: MEMORA_EASE_OUT,

              scrollTrigger: landingScrollTrigger({
                trigger: el,

                start: "top 88%",

                toggleActions: "play none none none",
              }),
            },
          );
        });
      });

      return () => mm.revert();
    },

    { scope: containerRef, dependencies: [] },
  );
}
