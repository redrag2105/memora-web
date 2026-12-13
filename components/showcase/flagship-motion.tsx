"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

let openingPlayed = false;

export function FlagshipHeroImage() {
  const [fallback, setFallback] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // An eager request may fail before React attaches the error handler.
    const original = image.current;
    if (fallback || !original?.complete || !original.currentSrc || original.naturalWidth) return;
    const retry = window.setTimeout(() => setFallback(true), 0);
    return () => window.clearTimeout(retry);
  }, [fallback]);

  return (
    <picture data-hero-fallback={fallback || undefined}>
      <source media="(max-width: 600px), (max-width: 900px) and (orientation: portrait)"
        srcSet={fallback ? "/showcase/luminous-signet-mobile.webp" : "/showcase/v4-silk-touch-mobile.webp"}
        width={fallback ? 820 : 800} height={fallback ? 667 : 1200} />
      {/* The two art-directed compositions are pre-compressed WebP files. */}
      <img ref={image} src={fallback ? "/showcase/luminous-signet.webp" : "/showcase/v4-silk-touch.webp"} alt=""
        width={1536} height={1024} fetchPriority="high" onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}

export function FlagshipMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const hero = marker.current?.closest<HTMLElement>("[data-flagship-hero]");
    const stage = hero?.querySelector("[data-hero-stage]");
    const campaign = hero?.querySelector("[data-hero-object]");
    const entrance = hero?.querySelector("[data-hero-entrance]");
    const accent = hero?.querySelector("[data-hero-accent]");
    if (!hero || !stage || !campaign || !entrance || !accent) return;

    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 901px) and (min-height: 541px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, ({ conditions }) => {
      if (!conditions?.motion) return;
      const { desktop } = conditions;

      if (!openingPlayed) {
        openingPlayed = true;
        const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (!location.hash && window.scrollY < 35 && navigation?.type !== "back_forward") {
          gsap.timeline({ defaults: { ease: "power2.out" } })
            .from(entrance, { y: 5, duration: .65 }, 0)
            .from(accent, { y: 5, duration: .53 }, .08);
        }
      }

      // The scroll range ends with the next chapter already in the viewport.
      // The crop never changes the document height or separates the ring from the hand.
      const reveal = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: {
        id: "memora-flagship-hero",
        trigger: hero,
        start: "top top",
        end: desktop ? "bottom 22%" : "bottom 34%",
        invalidateOnRefresh: true,
        scrub: true,
      } });

      if (desktop) {
        reveal.to(campaign, { scale: 1.045, y: 14, duration: .74 }, 0)
          .to(stage, { "--silk-edge": "116%", duration: .42 }, .58);
      } else {
        reveal.to(campaign, { y: 7, duration: 1 }, 0);
      }
    }, hero);

    return () => media.revert();
  }, { scope: marker });

  return <span ref={marker} hidden />;
}
