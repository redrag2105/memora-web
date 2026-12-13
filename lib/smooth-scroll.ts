"use client";

import Lenis, { type LenisOptions } from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap-setup";
import { registerLenis } from "@/components/landing/lenis-scroll-bridge";

export const SMOOTH_SCROLL_OPTIONS = {
  lerp: .075,
  smoothWheel: true,
  syncTouch: false,
  wheelMultiplier: .80,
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
  const lenis = new Lenis({
    ...SMOOTH_SCROLL_OPTIONS,
    ...options,
    virtualScroll: (data) => {
      const { deltaX, deltaY, event } = data;
      if (Math.abs(deltaX) > Math.abs(deltaY) && event.target instanceof Element &&
          event.target.closest("[data-lenis-prevent-horizontal]")) return false;
      return options.virtualScroll?.(data) ?? true;
    },
    prevent: (node) =>
      Boolean(
        node.closest("[data-ai-chat-root]") ||
          node.closest("[data-lenis-prevent], [role='dialog'], [role='menu'], [role='listbox']"),
      ) || Boolean(options.prevent?.(node)),
  });

  registerLenis(lenis);

  // Lenis writes to the real document scroller. ScrollTrigger observes that
  // same scroll position with its native listener and refreshes measurement.
  const onRefresh = () => lenis.resize();
  const onTicker = (time: number) => {
    lenis.raf(time * 1000);
  };

  ScrollTrigger.addEventListener("refresh", onRefresh);
  gsap.ticker.add(onTicker);

  const study = window as Window & { memoraReadScroll?: typeof readScroll; memoraResetScroll?: typeof resetScroll };
  function readScroll(inspect = false) {
    return {
      position: lenis.scroll, target: lenis.targetScroll, velocity: lenis.velocity, scrolling: lenis.isScrolling,
      triggers: inspect ? ScrollTrigger.getAll().map((trigger) => trigger.vars.id ?? null) : undefined,
    };
  }
  function resetScroll() {
    lenis.scrollTo(0, { immediate: true, force: true });
  }
  if (process.env.NODE_ENV === "development") {
    study.memoraReadScroll = readScroll;
    study.memoraResetScroll = resetScroll;
  }

  return {
    lenis,
    destroy() {
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      gsap.ticker.remove(onTicker);
      if (study.memoraReadScroll === readScroll) delete study.memoraReadScroll;
      if (study.memoraResetScroll === resetScroll) delete study.memoraResetScroll;
      registerLenis(null);
      lenis.destroy();
    },
  };
}
