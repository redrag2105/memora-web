"use client";

import { useEffect, type RefObject } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";

// Shared hover/interaction micro-animations for filter bars
// Applies consistent hover scale / shadow for toggle buttons and subtle lift for select triggers.
export const useFiltersAnimations = (rootRef: RefObject<HTMLDivElement | null>) => {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (prefersReducedMotion()) return; // respect user setting

    const hoverTargets: Element[] = Array.from(root.querySelectorAll("button[aria-label], .select-trigger, .view-toggle"));

    const enter = (el: Element) => gsap.to(el, { scale: 1.03, boxShadow: "0 6px 20px rgba(16,24,40,0.06)", duration: 0.18 });
    const leave = (el: Element) => gsap.to(el, { scale: 1, boxShadow: "none", duration: 0.18 });

    const listeners: Array<() => void> = [];

    hoverTargets.forEach((el) => {
      const mouseEnter = () => enter(el);
      const mouseLeave = () => leave(el);
      el.addEventListener("mouseenter", mouseEnter);
      el.addEventListener("mouseleave", mouseLeave);
      listeners.push(() => {
        el.removeEventListener("mouseenter", mouseEnter);
        el.removeEventListener("mouseleave", mouseLeave);
      });
    });

    // cleanup
    return () => {
      listeners.forEach((fn) => fn());
      gsap.killTweensOf(hoverTargets as any);
    };
  }, [rootRef]);
};

export default useFiltersAnimations;
