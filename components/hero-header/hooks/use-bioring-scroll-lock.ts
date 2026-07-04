"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  BIORING_FORCE_UNLOCK,
  BIORING_TRAVEL_COMPLETE,
} from "../hero-config";
import { startLenis, stopLenis } from "@/components/landing/lenis-scroll-bridge";

const BLOCKED_KEYS = new Set([
  " ",
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
]);

export function useBioringScrollLock() {
  const lockedRef = useRef(true);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const snapToTop = () => {
      if (!lockedRef.current) return;
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };

    const preventScroll = (event: Event) => {
      if (!lockedRef.current) return;
      event.preventDefault();
    };

    const preventKeyScroll = (event: KeyboardEvent) => {
      if (!lockedRef.current) return;
      if (BLOCKED_KEYS.has(event.key)) {
        event.preventDefault();
      }
    };

    const unlock = () => {
      if (!lockedRef.current) return;
      lockedRef.current = false;

      html.style.overflow = "";
      body.style.overflow = "";
      html.style.overscrollBehavior = "";
      body.classList.remove("bioring-scroll-locked");
      startLenis();

      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }

      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    };

    lockedRef.current = true;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.classList.add("bioring-scroll-locked");
    stopLenis();
    window.scrollTo(0, 0);

    window.addEventListener("scroll", snapToTop, { passive: true });
    window.addEventListener("wheel", preventScroll, { passive: false });
    window.addEventListener("touchmove", preventScroll, { passive: false });
    window.addEventListener("keydown", preventKeyScroll);
    window.addEventListener(BIORING_TRAVEL_COMPLETE, unlock);
    window.addEventListener(BIORING_FORCE_UNLOCK, unlock);

    fallbackTimer = setTimeout(unlock, 9500);

    return () => {
      lockedRef.current = false;
      html.style.overflow = "";
      body.style.overflow = "";
      html.style.overscrollBehavior = "";
      body.classList.remove("bioring-scroll-locked");
      startLenis();

      if (fallbackTimer) clearTimeout(fallbackTimer);

      window.removeEventListener("scroll", snapToTop);
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      window.removeEventListener("keydown", preventKeyScroll);
      window.removeEventListener(BIORING_TRAVEL_COMPLETE, unlock);
      window.removeEventListener(BIORING_FORCE_UNLOCK, unlock);
    };
  }, []);
}
