"use client";

import type { RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

export function useCollectionDetailAnimations(rootRef: RefObject<HTMLElement | null>) {
  useGSAP(() => {
    const root = rootRef.current;
    if (!root) return;
    const hero = root.querySelector("[data-collection-hero]");
    const media = root.querySelectorAll("[data-hero-media], [data-hero-frame]");
    const story = root.querySelector("[data-story]");
    const storyMedia = root.querySelector("[data-story-media]");
    const queries = gsap.matchMedia();

    queries.add("(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
      if (hero && media.length) {
        gsap.to(media, {
          yPercent: 7,
          ease: "none",
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
        });
      }
      if (story && storyMedia) {
        gsap.fromTo(storyMedia, { y: 15, clipPath: "inset(6% 4% 6% 4%)" }, {
          y: 0,
          clipPath: "inset(0%)",
          ease: "none",
          scrollTrigger: { trigger: story, start: "top 90%", end: "top 43%", scrub: true },
        });
      }
    });
    return () => queries.revert();
  }, { scope: rootRef });
}
