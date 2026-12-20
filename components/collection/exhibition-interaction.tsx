"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { useCollectionEntry } from "@/components/page-transition-layer";
import styles from "./collection-exhibition.module.css";

export function CollectionEntrance() {
  const stage = useRef<HTMLDivElement>(null);
  const entry = useCollectionEntry();

  useGSAP(() => {
    const element = stage.current;
    const preference = matchMedia(reducedMotionQuery);
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!element || entry === "restore" || entry === "gateway" || preference.matches || document.hidden ||
        location.hash || (entry === "document" && navigation?.type === "back_forward")) return;

    const controller = new AbortController();
    element.dataset.collectionEntrance = "opening";
    const doors = gsap.to("[data-collection-door]", {
      xPercent: (index: number) => index ? 108 : -108,
      rotationY: (index: number) => index ? -24 : 24,
      duration: 1.2,
      ease: "power2.inOut",
      onComplete: settle,
    });

    function settle() {
      if (!element) return;
      element.dataset.collectionEntrance = "settled";
      doors.kill();
      controller.abort();
    }
    const options = { signal: controller.signal };
    preference.addEventListener("change", settle, options);
    window.addEventListener("wheel", settle, { ...options, passive: true });
    window.addEventListener("touchmove", settle, { ...options, passive: true });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" || event.key === "Tab") settle();
    }, options);
    return settle;
  }, { scope: stage });

  return <div ref={stage} className={styles.entrance} data-collection-entrance="idle" aria-hidden="true">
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
