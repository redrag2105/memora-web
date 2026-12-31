"use client";

import { useEffect, useRef, useState } from "react";
import { restorePageScroll } from "@/components/landing/lenis-scroll-bridge";
import { gsap, requestScrollRefresh, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import { homeScrollProfile } from "@/lib/motion";
import { drawFold, foldGeometry } from "./silk-fold";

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
        srcSet={fallback ? "/showcase/luminous-signet-mobile.webp" : "/showcase/first-encounter-daylight-mobile.webp"}
        width={fallback ? 820 : 810} height={fallback ? 667 : 941} />
      {/* These art-directed WebPs are served without a second resizing request. */}
      <img ref={image} src={fallback ? "/showcase/luminous-signet.webp" : "/showcase/first-encounter-daylight.webp"} alt=""
        width={fallback ? 1536 : 1672} height={fallback ? 1024 : 941}
        fetchPriority="high" onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}

export function FlagshipMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const scene = marker.current?.closest<HTMLElement>("[data-curtain-scene]");
    const hero = scene?.querySelector<HTMLElement>("[data-flagship-hero]");
    const stage = hero?.querySelector<HTMLElement>("[data-hero-stage]");
    const frame = hero?.querySelector<HTMLElement>("[data-curtain-frame]");
    const incoming = scene?.querySelector<HTMLElement>("[data-curtain-incoming]");
    const anchor = scene?.querySelector<HTMLElement>("#capabilities");
    const path = scene?.querySelector<SVGPathElement>("[data-curtain-path]");
    const fabric = scene?.querySelector<HTMLCanvasElement>("[data-curtain-fabric] canvas");
    const copy = hero?.querySelector<HTMLElement>("[data-curtain-outgoing-copy]");
    const controls = Array.from(hero?.querySelectorAll<HTMLElement>("a[href]") ?? []);
    if (!scene || !hero || !stage || !frame || !incoming || !anchor || !path || !fabric || !copy) return;
    const initialHash = location.hash;
    const target = initialHash && initialHash !== "#top" ? document.getElementById(initialHash.slice(1)) : null;
    let anchorFrame = 0;
    const anchorInput = new AbortController();
    if (target && scene.parentElement?.contains(target)) {
      requestScrollRefresh();
      const cancelAnchor = () => { cancelAnimationFrame(anchorFrame); anchorInput.abort(); };
      const options = { signal: anchorInput.signal, passive: true };
      window.addEventListener("wheel", cancelAnchor, options);
      window.addEventListener("pointerdown", cancelAnchor, options);
      window.addEventListener("keydown", cancelAnchor, options);
      anchorFrame = requestAnimationFrame(() => {
        // All the layout effects have attached their stages before measuring the deep link.
        if (location.hash === initialHash) {
          const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
          restorePageScroll(window.scrollY + target.getBoundingClientRect().top - margin);
          ScrollTrigger.update();
        }
        anchorInput.abort();
      });
    }

    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 901px) and (min-height: 690px)",
      narrow: "(max-width: 900px) and (min-height: 690px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, ({ conditions }) => {
      if (!conditions?.motion) return;
      if (!(conditions.desktop || conditions.narrow) || !CSS.supports("clip-path", "url(#memora-curtain)") ||
        incoming.dataset.curtainReadiness === "pending") return;

      const brush = fabric.getContext("2d", { willReadFrequently: true, alpha: true });
      if (!brush) return;
      const clear = () => {
        hero.inert = false;
        incoming.inert = false;
        controls.forEach((link) => { link.inert = false; });
        frame.style.removeProperty("translate");
        stage.style.removeProperty("translate");
        copy.style.removeProperty("opacity");
        hero.removeAttribute("data-curtain-removed");
        scene.removeAttribute("data-curtain-active");
        scene.removeAttribute("data-curtain-covered");
        scene.removeAttribute("data-curtain-state");
        scene.style.removeProperty("--curtain-progress");
        fabric.width = 0;
        fabric.style.removeProperty("opacity");
        fabric.style.removeProperty("transform");
        fabric.style.removeProperty("height");
        path.setAttribute("d", "M0 0H1000V1000H0Z");
      };
      scene.setAttribute("data-curtain-covered", "");
      scene.setAttribute("data-curtain-active", "");
      if (Math.max(hero.scrollHeight, incoming.scrollHeight) > hero.clientHeight + 2) {
        clear();
        return;
      }

      const lift = { progress: 0 };
      const fabricMotion = { tension: 0, hem: 0 };
      const unit = gsap.utils.clamp(0, 1);
      let height = hero.offsetHeight;
      let stageHeight = stage.offsetHeight;
      let shift = 0;
      let copyTop = 0;
      let linkBounds: Array<{ top: number; bottom: number }> = [];
      let painted = -1;
      const measure = () => {
        painted = -1;
        const frame = hero.getBoundingClientRect();
        height = frame.height;
        // The full-resolution mask defines the edge. Only the soft shading
        // is sampled at a bounded resolution to limit each canvas upload.
        const width = Math.min(1152, Math.round(frame.width * Math.min(devicePixelRatio, 1.5)));
        if (fabric.width !== width) fabric.width = width;
        stageHeight = stage.offsetHeight;
        copyTop = copy.getBoundingClientRect().top - frame.top + shift;
        linkBounds = controls.map((link) => {
          const rect = link.getBoundingClientRect();
          return { top: rect.top - frame.top + shift, bottom: rect.bottom - frame.top + shift };
        });
      };
      const setInert = (node: HTMLElement, value: boolean) => {
        if (node.inert === value) return;
        if (value && node.contains(document.activeElement)) anchor.focus({ preventScroll: true });
        node.inert = value;
      };
      const paint = () => {
        const progress = lift.progress;
        if (progress === painted && (progress === 0 || progress === 1)) return;
        painted = progress;
        // The front of the campaign retreats with the seam. The hem and its shadow have separate profiles.
        const narrow = Boolean(conditions.narrow);
        const fold = foldGeometry(progress, height, narrow, fabricMotion);
        const follow = narrow ? unit((progress - .37) / .43) : unit((progress - .18) / .46);
        const pace = follow * follow * (3 - 2 * follow);
        const bodyTravel = fold.travel + fold.foldDepth / 1000 * .68;
        shift = bodyTravel * height;
        const photoTravel = shift * gsap.utils.interpolate(narrow ? .61 : .66, 1, pace);
        // The existing portrait can retreat only as far as the deepest visible part of the fold.
        const photoLimit = Math.max(0, stageHeight - fold.backingEdge * height);
        const blend = Math.max(0, 12 - Math.abs(photoTravel - photoLimit));
        const photoShift = Math.max(0, Math.min(photoTravel, photoLimit) - blend * blend / 48);
        frame.style.translate = `0 ${-shift}px`;
        stage.style.translate = `0 ${-photoShift}px`;
        path.setAttribute("d", fold.clip);
        if (fabric.style.height !== fold.stripHeight + "px") fabric.style.height = fold.stripHeight + "px";
        fabric.style.transform = `translate3d(0,${fold.stripTop}px,0)`;
        const rows = Math.min(240, fold.stripHeight);
        if (fabric.height !== rows) fabric.height = rows;
        if (fold.foldDepth > 0) drawFold(brush, fold);
        else brush.clearRect(0, 0, 1000, 1000);
        fabric.style.opacity = String(unit(progress / .075) * unit((1 - progress) / .12));
        const copyScore = unit((progress - .27) / .45);
        const copyClarity = (1 - copyScore * copyScore * (3 - 2 * copyScore)) * unit((copyTop - shift - 43) / 74);
        copy.style.opacity = String(copyClarity);
        for (const [index, link] of controls.entries()) {
          const { top, bottom } = linkBounds[index];
          const hiddenCopy = copy.contains(link) && copyClarity < .65;
          setInert(link, hiddenCopy || top - shift < 85 || bottom - shift > height * fold.safeEdge - 8);
        }
        const covered = progress < .001;
        const revealed = progress >= .997;
        const state = covered ? "covered" : revealed ? "revealed" : "revealing";
        if (scene.dataset.curtainState !== state) {
          scene.toggleAttribute("data-curtain-covered", covered);
          scene.dataset.curtainState = state;
        }
        const position = progress.toFixed(4);
        if (scene.style.getPropertyValue("--curtain-progress") !== position) scene.style.setProperty("--curtain-progress", position);
        setInert(incoming, !revealed);
        setInert(hero, revealed);
        hero.toggleAttribute("data-curtain-removed", revealed);
      };

      let paintPending = false;
      const flush = () => { paintPending = false; paint(); };
      const schedulePaint = () => {
        if (paintPending) return;
        paintPending = true;
        gsap.ticker.add(flush, true);
      };
      measure();
      try {
        const tension = gsap.quickTo(fabricMotion, "tension", { duration: .14, ease: "power2.out", onUpdate: schedulePaint });
        const hemFollow = gsap.quickTo(fabricMotion, "hem", { duration: .25, ease: "power2.out", onUpdate: schedulePaint });
        const settle = gsap.delayedCall(.08, () => { tension(0); hemFollow(0); }).pause();
        const timeline = gsap.timeline({
          onUpdate: schedulePaint,
          scrollTrigger: {
            id: "memora-flagship-hero",
            trigger: scene,
            start: "top top",
            end: () => "+=" + (anchor.offsetTop - parseFloat(getComputedStyle(anchor).scrollMarginTop)),
            scrub: homeScrollProfile().curtainScrub,
            invalidateOnRefresh: true,
            onUpdate: (trigger) => {
              const velocity = gsap.utils.clamp(-1, 1, trigger.getVelocity() / 2100);
              tension(trigger.isActive ? velocity : 0);
              hemFollow(trigger.isActive ? velocity : 0);
              settle.restart(true);
            },
            onRefresh: () => { measure(); paint(); },
          },
        }).to(lift, { progress: 1, ease: "none", duration: 1 });
        if (!timeline.scrollTrigger) {
          timeline.kill();
          clear();
          return;
        }
        paint();
        return () => {
          gsap.ticker.remove(flush);
          const focused = document.activeElement;
          const keepChapter = focused === anchor || incoming.contains(focused);
          clear();
          if (keepChapter && scene.isConnected) focused?.scrollIntoView({ block: "nearest", behavior: "instant" });
        };
      } catch {
        gsap.ticker.remove(flush);
        clear();
      }
    }, scene);
    return () => {
      cancelAnimationFrame(anchorFrame);
      anchorInput.abort();
      media.revert();
    };
  }, { scope: marker });

  return <span ref={marker} hidden />;
}
