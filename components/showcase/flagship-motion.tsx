"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

let openingPlayed = false;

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
      <source media="(max-width: 600px), (max-width: 900px) and (orientation: portrait)"
        srcSet={fallback ? "/showcase/luminous-signet-mobile.webp" : "/showcase/v3-portrait-mobile.webp"}
        width={fallback ? 820 : 760} height={fallback ? 667 : 861} />
      {/* The desktop and phone crops are pre-compressed WebP files. */}
      <img ref={image} src={fallback ? "/showcase/luminous-signet.webp" : "/showcase/v3-portrait.webp"} alt=""
        width={1536} height={1024} fetchPriority="high" onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}

export function FlagshipMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const hero = marker.current?.closest<HTMLElement>("[data-flagship-hero]");
    if (!hero) return;
    const stage = hero.querySelector<HTMLElement>("[data-hero-stage]");
    const campaign = hero.querySelector("[data-hero-object]");
    const portrait = campaign?.querySelector("img");
    const entrance = hero.querySelector("[data-hero-entrance]");
    const atmosphere = hero.querySelector("[data-hero-atmosphere]");
    const foreground = hero.querySelector("[data-hero-foreground]");
    const accent = hero.querySelector("[data-hero-accent]");
    const macro = hero.querySelector("[data-hero-macro]");
    const photo = hero.querySelector<HTMLElement>("[data-macro-photo]");
    const grooves = hero.querySelectorAll("[data-macro-grooves] path");
    const mark = hero.querySelector("[data-match-mark]");
    if (!stage || !campaign || !portrait || !entrance || !atmosphere || !foreground || !accent || !macro || !photo || !mark) return;

    const initialHash = location.hash;
    const anchor = initialHash ? document.getElementById(initialHash.slice(1)) : null;
    const chapterAnchor = anchor && anchor !== hero.parentElement && hero.parentElement?.contains(anchor) && !hero.contains(anchor);
    let restoreFrame = 0;
    const restoreAnchor = () => {
      // A saved scroll position can include the sticky scene's extra height. Resolve the actual chapter after restoration.
      restoreFrame = requestAnimationFrame(() => {
        restoreFrame = requestAnimationFrame(() => {
          if (location.hash === initialHash) anchor?.scrollIntoView({ block: "start", behavior: "instant" });
        });
      });
    };
    if (chapterAnchor) {
      if (document.readyState === "complete") restoreAnchor();
      else window.addEventListener("load", restoreAnchor, { once: true });
    }

    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 901px) and (min-height: 541px)",
      portrait: "(max-width: 900px) and (min-height: 541px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, ({ conditions }) => {
      if (!conditions?.motion) return;
      const { desktop, portrait: portraitViewport } = conditions;
      if (!openingPlayed) {
        openingPlayed = true;
        const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (!location.hash && window.scrollY < 35 && navigation?.type !== "back_forward") {
          gsap.timeline({ defaults: { ease: "power2.out" } })
            .from(entrance, { scale: 1.024, duration: 0.8 }, 0)
            .from(atmosphere, { opacity: 0.78, duration: 0.75 }, 0)
            .from(accent, { y: 7, duration: 0.62 }, 0.1);
        }
      }
      if (!desktop && !portraitViewport) return;

      let disposed = false;
      let awaitingAnchor = Boolean(chapterAnchor);
      let scene: ReturnType<typeof gsap.context> | undefined;
      const macroImage = new Image(1440, 960);
      macroImage.alt = "";
      macroImage.decoding = "async";
      macroImage.fetchPriority = "low";

      function activate() {
        if (!hero || !stage || !photo || disposed) return;
        if (window.scrollY > stage.offsetHeight * .28) {
          awaitingAnchor = false;
          return;
        }
        if (awaitingAnchor) return;
        window.removeEventListener("scroll", activate);
        photo.append(macroImage);
        hero.setAttribute("data-match-ready", "");
        scene = gsap.context(() => {
          gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: {
            id: "memora-flagship-hero",
            trigger: hero,
            start: "top top",
            end: () => `+=${desktop ? hero.offsetHeight - stage.offsetHeight + Math.min(265, innerHeight * .3) : stage.offsetHeight * .69}`,
            invalidateOnRefresh: true,
            scrub: true,
          } })
            .to(atmosphere, { yPercent: -8, duration: .58 }, 0)
            .to(foreground, { yPercent: -13, opacity: .65, duration: .52 }, 0)
            .to(campaign, { scale: desktop ? 1.94 : 1.38, x: () => -stage.clientWidth * (desktop ? .23 : .035), yPercent: -5, duration: .67 }, 0)
            .fromTo(macro, { autoAlpha: 0, scale: .99 }, { autoAlpha: 1, scale: 1, ease: "power2.inOut", duration: .09 }, .54)
            .fromTo(grooves, { opacity: 0, strokeDasharray: "1 1", strokeDashoffset: 1 }, { opacity: 1, strokeDashoffset: 0, duration: .17 }, .66)
            .to(photo, { opacity: 0, duration: .23 }, .72)
            .to(grooves, { opacity: 0, duration: .14 }, .81)
            .fromTo(mark, { opacity: 0, scale: .93, transformOrigin: "center" }, { opacity: 1, scale: 1, duration: .17 }, .77)
            .to(mark, { opacity: .9, duration: .06 }, .94);
        }, hero);
      }

      const observer = new IntersectionObserver(async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          await portrait.decode();
          if (disposed || portrait.closest("[data-hero-fallback]")) return;
          macroImage.src = "/showcase/v3-macro.webp";
          await macroImage.decode();
          if (disposed) return;
          window.addEventListener("scroll", activate, { passive: true });
          activate();
        } catch { /* A failed plate leaves the complete campaign and native scroll. */ }
      });
      observer.observe(stage);

      return () => {
        disposed = true;
        observer.disconnect();
        window.removeEventListener("scroll", activate);
        scene?.revert();
        hero.removeAttribute("data-match-ready");
        macroImage.remove();
      };
    }, hero);
    return () => {
      cancelAnimationFrame(restoreFrame);
      window.removeEventListener("load", restoreAnchor);
      media.revert();
    };
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
