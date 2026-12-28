"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import styles from "./collection-exhibition.module.css";

export function CollectionEntrance({ arrived, documentEntry }: { arrived: boolean; documentEntry: boolean }) {
  const stage = useRef<HTMLDivElement>(null);

  useGSAP((_, contextSafe) => {
    const element = stage.current;
    if (!element || !arrived || !contextSafe) return;
    element.dataset.collectionEntrance = "closed";
    const preference = matchMedia(reducedMotionQuery);
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const controller = new AbortController();
    let firstFrame = 0;
    let secondFrame = 0;
    let doors: gsap.core.Tween | undefined;
    const scene = document.getElementById("storefront-content");
    const ready = "[data-collection-cabinet], [data-storefront-route-error]";
    const observer = new MutationObserver(openWhenReady);

    function settle() {
      if (!element) return;
      element.dataset.collectionEntrance = "settled";
      doors?.kill();
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      observer.disconnect();
      controller.abort();
    }
    function openWhenReady() {
      if (!element || firstFrame || !scene?.querySelector(ready)) return;
      observer.disconnect();
      // Paint the same closed panels even when a prefetched destination commits immediately.
      firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(startOpening);
      });
    }
    const startOpening = contextSafe(() => {
      element.dataset.collectionEntrance = "opening";
      doors = gsap.to(element.querySelectorAll("[data-collection-door]"), {
        xPercent: (index: number) => index ? 108 : -108,
        rotationY: (index: number) => index ? -24 : 24,
        duration: 1.2, ease: "power2.inOut", onComplete: settle,
      });
    });
    if (!scene || preference.matches || document.hidden || location.hash || documentEntry && navigation?.type === "back_forward") {
      settle();
      return;
    }
    const options = { signal: controller.signal };
    preference.addEventListener("change", settle, options);
    const skipOpening = () => { if (firstFrame) settle(); };
    window.addEventListener("wheel", skipOpening, { ...options, passive: true });
    window.addEventListener("touchmove", skipOpening, { ...options, passive: true });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" || event.key === "Tab") skipOpening();
    }, options);
    observer.observe(scene, { childList: true, subtree: true });
    openWhenReady();
    return settle;
  }, { scope: stage, dependencies: [arrived], revertOnUpdate: true });

  return <div ref={stage} className={styles.entrance} data-collection-entrance="closed"
    data-collection-document-entry={documentEntry || undefined} aria-hidden="true">
    <div className={styles.entranceDoor} data-collection-door="left" />
    <div className={styles.entranceDoor} data-collection-door="right" />
  </div>;
}

export function CabinetMotion({ children, count }: { children: ReactNode; count: number }) {
  const list = useRef<HTMLUListElement>(null);
  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      if (document.visibilityState === "hidden") return;
      gsap.from("[data-exhibit-arrival]", {
        y: -18, rotate: -7, duration: .72, stagger: .08, ease: "power3.out",
      });
    }, list);
    return () => motion.revert();
  }, { scope: list });
  return <ul ref={list} className={styles.cabinetGrid} data-count={count} role="list" aria-label="Published collections">{children}</ul>;
}

export function CatalogRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className={styles.retry} disabled={pending}
    onClick={() => startTransition(() => router.refresh())}>{pending ? "Checking…" : "Try again"}</button>;
}
