"use client";

import Lenis, { type LenisOptions } from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { configureLandingScroll } from "@/components/landing/landing-scroll-config";
import { registerLenis } from "@/components/landing/lenis-scroll-bridge";

gsap.registerPlugin(ScrollTrigger);

const LUXURY_EASE = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

export const SMOOTH_SCROLL_OPTIONS = {
  duration: 1.26,
  easing: LUXURY_EASE,
  lerp: 0.078,
  smoothWheel: true,
  syncTouch: true,
  syncTouchLerp: 0.09,
  touchInertiaExponent: 30,
  wheelMultiplier: 0.74,
  touchMultiplier: 1,
  gestureOrientation: "vertical",
  orientation: "vertical",
  overscroll: false,
  autoResize: true,
  autoRaf: false,
} satisfies LenisOptions;

type SmoothScrollController = {
  lenis: Lenis;
  destroy: () => void;
};

export function createSmoothScroll(
  options: Partial<LenisOptions> = {},
): SmoothScrollController {
  configureLandingScroll();

  const root = document.documentElement;
  const lenis = new Lenis({
    ...SMOOTH_SCROLL_OPTIONS,
    ...options,
    prevent: (node) =>
      Boolean(
        node.closest("[data-ai-chat-root]") ||
          node.closest("[data-lenis-prevent]"),
      ) || Boolean(options.prevent?.(node)),
  });

  registerLenis(lenis);

  ScrollTrigger.scrollerProxy(root, {
    scrollTop(value) {
      if (typeof value === "number") {
        lenis.scrollTo(value, { immediate: true });
      }

      return lenis.scroll;
    },
    getBoundingClientRect() {
      return {
        top: 0,
        left: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    },
    pinType: "fixed",
  });

  const onRefresh = () => lenis.resize();
  const onTicker = (time: number) => {
    lenis.raf(time * 1000);
  };

  lenis.on("scroll", ScrollTrigger.update);
  ScrollTrigger.addEventListener("refresh", onRefresh);
  gsap.ticker.add(onTicker);
  gsap.ticker.lagSmoothing(0);

  lenis.start();

  const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 120);
  const loadRefresh = () => ScrollTrigger.refresh();
  window.addEventListener("load", loadRefresh, { once: true });

  return {
    lenis,
    destroy() {
      window.clearTimeout(refreshId);
      window.removeEventListener("load", loadRefresh);
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      ScrollTrigger.scrollerProxy(root, {});
      gsap.ticker.remove(onTicker);
      registerLenis(null);
      lenis.destroy();
    },
  };
}
