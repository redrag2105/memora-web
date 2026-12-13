"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

export function FlagshipHeroImage() {
  const [fallback, setFallback] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // The eager request can fail before React attaches the error handler.
    const original = image.current;
    if (fallback || !original?.complete || !original.currentSrc || original.naturalWidth) return;
    const retry = window.setTimeout(() => setFallback(true), 0);
    return () => window.clearTimeout(retry);
  }, [fallback]);
  return (
    <picture data-hero-fallback={fallback || undefined}>
      <source media="(max-width: 900px)"
        srcSet={fallback ? "/showcase/luminous-signet-mobile.webp" : "/showcase/v2-signet-mobile.webp"} />
      {/* The desktop and phone crops are pre-compressed WebP files. */}
      <img ref={image} src={fallback ? "/showcase/luminous-signet.webp" : "/showcase/v2-signet.webp"} alt=""
        width={1320} height={880} fetchPriority="high" onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}

export function FlagshipMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const home = marker.current?.parentElement;
    const hero = home?.querySelector("[data-flagship-hero]");
    if (!hero) return;
    const subject = hero.querySelector("[data-hero-object]");
    const atmosphere = hero.querySelector("[data-hero-atmosphere]");
    const foreground = hero.querySelector("[data-hero-foreground]");
    const accent = hero.querySelector("[data-hero-accent]");
    if (!subject || !atmosphere || !foreground || !accent) return;

    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 901px)",
      mobile: "(max-width: 900px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, ({ conditions }) => {
      if (!conditions?.motion) return;
      // Skip the opening settle when a reload restores an anchor or past scroll.
      if (!location.hash && window.scrollY < 64) {
        gsap.timeline({ defaults: { ease: "power3.out" } })
          .from(atmosphere, { opacity: 0.46, duration: 0.65 }, 0)
          .from(subject, { y: conditions.desktop ? 24 : 12, duration: 0.74 }, 0.06)
          .from(accent, { y: 8, duration: 0.6 }, 0.15);
      }
      if (conditions.desktop) {
        const scroll = gsap.timeline({ scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: true,
          id: "memora-flagship-hero",
        }, defaults: { ease: "none" } });
        scroll.to(atmosphere, { yPercent: 9 }, 0)
          .to(subject.parentElement, { yPercent: 11 }, 0)
          .to(foreground, { yPercent: 17, opacity: 0.12 }, 0);
      }
    }, hero);
    return () => media.revert();
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
