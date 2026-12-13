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
        srcSet={fallback ? "/showcase/luminous-signet-mobile.webp" : "/showcase/v5-soft-radiance-mobile.webp"}
        width={fallback ? 820 : 800} height={fallback ? 667 : 1200} />
      {/* These art-directed WebPs are served without a second resizing request. */}
      <img ref={image} src={fallback ? "/showcase/luminous-signet.webp" : "/showcase/v5-soft-radiance.webp"} alt=""
        width={1536} height={1024} fetchPriority="high" onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}

export function FlagshipMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const scene = marker.current?.closest<HTMLElement>("[data-curtain-scene]");
    const hero = scene?.querySelector<HTMLElement>("[data-flagship-hero]");
    const incoming = scene?.querySelector<HTMLElement>("[data-curtain-incoming]");
    const anchor = scene?.querySelector<HTMLElement>("#capabilities");
    const path = scene?.querySelector<SVGPathElement>("[data-curtain-path]");
    const campaign = hero?.querySelector<HTMLElement>("[data-hero-object]");
    const portrait = hero?.querySelector("[data-hero-entrance]");
    const lines = hero?.querySelectorAll("[data-hero-line]");
    const traceControls = incoming?.querySelector("[data-trace-controls]");
    const traceCopy = incoming?.querySelector<HTMLElement>("[data-curtain-copy]");
    const traceHeading = traceCopy?.querySelector("h2");
    if (!scene || !hero || !incoming || !anchor || !path || !campaign || !portrait || !lines || !traceControls || !traceCopy || !traceHeading) return;

    const initialHash = location.hash;
    const target = initialHash && initialHash !== "#top" ? document.getElementById(initialHash.slice(1)) : null;
    if (target && scene.parentElement?.contains(target)) {
      let restoreFrame = 0;
      const restore = () => {
        restoreFrame = requestAnimationFrame(() => {
          if (location.hash === initialHash) target.scrollIntoView({ block: "start", behavior: "instant" });
        });
      };
      // A reload may restore the saved coordinate from the enhanced layout instead of the anchor.
      if (document.readyState === "complete") restore();
      else window.addEventListener("load", restore, { once: true });
      return () => {
        window.removeEventListener("load", restore);
        cancelAnimationFrame(restoreFrame);
      };
    }

    const heroCopy = [...hero.querySelectorAll<HTMLElement>("[data-hero-copy], a")];
    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 901px) and (min-height: 690px)",
      portrait: "(max-width: 900px) and (min-height: 690px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, ({ conditions }) => {
      if (!conditions?.motion) return;
      const { desktop, portrait: narrow } = conditions;

      if (!openingPlayed) {
        openingPlayed = true;
        const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (window.scrollY < 35 && navigation?.type !== "back_forward") {
          gsap.timeline({ defaults: { ease: "power3.out" } })
            .from(portrait, { scale: 1.058, y: 16, duration: .95 }, 0)
            .from(lines, { y: 26, opacity: .76, duration: .71, stagger: .11 }, .09);
        }
      }

      if (!(desktop || narrow) || !CSS.supports("clip-path", "url(#memora-curtain)")) return;

      const clear = () => {
        hero.inert = false;
        incoming.inert = false;
        for (const item of heroCopy) {
          item.inert = false;
          item.style.removeProperty("opacity");
        }
        campaign.style.removeProperty("translate");
        traceCopy.style.removeProperty("opacity");
        hero.removeAttribute("data-curtain-removed");
        scene.removeAttribute("data-curtain-active");
        scene.removeAttribute("data-curtain-covered");
        path.setAttribute("d", "M0 0H1V1H0Z");
      };

      scene.setAttribute("data-curtain-covered", "");
      scene.setAttribute("data-curtain-active", "");
      if (Math.max(hero.scrollHeight, incoming.scrollHeight) > hero.clientHeight + 2) {
        clear();
        return;
      }

      const lift = { progress: 0 };
      let copyBottoms: number[] = [];
      let traceTop = 1;
      let headingTop = 0;
      let headingRight = 0;
      const unit = gsap.utils.clamp(0, 1);
      const measure = () => {
        const frame = hero.getBoundingClientRect();
        const chapter = incoming.getBoundingClientRect();
        const heading = document.createRange();
        heading.selectNodeContents(traceHeading);
        const ink = heading.getBoundingClientRect();
        copyBottoms = heroCopy.map((item) => (item.getBoundingClientRect().bottom - frame.top) / frame.height);
        traceTop = (traceControls.getBoundingClientRect().top - chapter.top) / frame.height;
        headingTop = (ink.top - chapter.top) / frame.height;
        headingRight = (ink.right - chapter.left) / chapter.width;
      };
      const paint = () => {
        const edge = 1 - lift.progress;
        const fold = edge ? Math.sin(Math.PI * lift.progress) * (desktop ? .12 : .062) : 0;
        const left = edge - fold;
        const right = edge + fold * .82;
        // A continuous edge across the photograph and copy uncovers the real chapter behind it.
        path.setAttribute("d", `M0 0H1V${right}C.85 ${edge + fold} .73 ${edge + fold * .67} .60 ${edge + fold * .30}S.21 ${edge - fold * .48} 0 ${left}Z`);
        // Leave the portrait framed through the midpoint, then lift the whole plate with the retreating edge.
        const retreat = unit((lift.progress - .48) / .47);
        campaign.style.translate = `0 ${-retreat * (desktop ? 44 : 65)}%`;
        // Fade complete copy blocks just before the edge would cut through their text.
        for (const [index, item] of heroCopy.entries()) {
          const bottom = copyBottoms[index];
          const clarity = unit((left - bottom) / Math.min(.038, Math.max(.004, 1 - bottom)));
          item.style.opacity = String(clarity);
          const obscured = clarity < 1;
          if (item.inert !== obscured) item.inert = obscured;
        }
        const headingEdge = edge + fold * (2 * headingRight - .8);
        traceCopy.style.opacity = String(unit((headingTop - headingEdge) / .044));
        const fullyLifted = lift.progress >= .999;
        const traceObscured = !fullyLifted && edge + fold > traceTop;
        scene.toggleAttribute("data-curtain-covered", lift.progress < .001);
        if (incoming.inert !== traceObscured) incoming.inert = traceObscured;
        if (hero.inert !== fullyLifted) hero.inert = fullyLifted;
        hero.toggleAttribute("data-curtain-removed", fullyLifted);
      };

      measure();
      try {
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          onUpdate: paint,
          scrollTrigger: {
            id: "memora-flagship-hero",
            trigger: scene,
            start: "top top",
            // The two overlapping grid items share this exact amount of sticky travel.
            end: () => `+=${scene.offsetHeight - hero.offsetHeight}`,
            scrub: true,
            invalidateOnRefresh: true,
            onRefresh: () => { measure(); paint(); },
          },
        }).to(lift, { progress: 1, duration: 1 });

        if (!timeline.scrollTrigger) {
          timeline.kill();
          clear();
          return;
        }
        paint();
        return () => {
          const focused = document.activeElement;
          const keepChapter = focused === anchor || incoming.contains(focused);
          clear();
          if (keepChapter && scene.isConnected) focused?.scrollIntoView({ block: "nearest", behavior: "instant" });
        };
      } catch {
        clear();
      }
    }, scene);

    return () => media.revert();
  }, { scope: marker });

  return <span ref={marker} hidden />;
}
