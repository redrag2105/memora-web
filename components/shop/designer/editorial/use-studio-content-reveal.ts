"use client";

import { useRef, type RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { motionTiming, reducedMotionQuery } from "@/lib/motion";

/** Keep the final DOM readable and interactive, including during fast reversals. */
export function useStudioArrival(target: RefObject<HTMLElement | null>, identity: string, kind: "title" | "scene" | "detail") {
  useGSAP(() => {
    const element = target.current;
    const preference = matchMedia(reducedMotionQuery);
    if (!element || preference.matches || element.closest("[data-route-loading], [data-catalog-loading]")) return;
    const timeline = gsap.timeline({ defaults: { ease: "sine.out" } });
    if (kind === "scene") {
      // Both theme images share one camera. Never scale the canvas or its pointer surface.
      const images = element.querySelectorAll("[data-studio-artwork] > img");
      if (images.length) timeline.from(images, { scale: 1.024, duration: 1.15, clearProps: "transform" }, 0);
    } else if (kind === "title") {
      const accent = element.querySelector("em");
      timeline.from(element, { y: 9, opacity: .78, duration: motionTiming.cinematic / 1000,
        clearProps: "opacity,transform" }, 0);
      if (accent) timeline.fromTo(accent, { clipPath: "inset(-30% 48% -30% -12%)" }, {
        clipPath: "inset(-30% -12% -30% -12%)", ease: "sine.out",
        duration: motionTiming.cinematic / 1000, clearProps: "clipPath" }, 0);
    } else {
      timeline.from(element, { y: 5, opacity: .8, duration: .42,
        clearProps: "opacity,transform" });
    }
    const settle = () => timeline.progress(1);
    preference.addEventListener("change", settle);
    return () => preference.removeEventListener("change", settle);
  }, { scope: target, dependencies: [identity, kind], revertOnUpdate: true });
}

export function useStudioContentReveal(body: RefObject<HTMLElement | null>, step: string, active = true, duration: number = 480) {
  const visibleStep = useRef<string>(undefined);
  useGSAP(() => {
    const previous = visibleStep.current;
    visibleStep.current = active ? step : undefined;
    const region = body.current;
    const preference = window.matchMedia(reducedMotionQuery);
    if (!region || !active || !previous || previous === step || preference.matches) return;
    const motion = gsap.fromTo(region, { opacity: .76, y: 8 }, {
      opacity: 1, y: 0, duration: duration / 1000, ease: "sine.out", clearProps: "opacity,transform",
    });
    const cancel = () => motion.revert();
    preference.addEventListener("change", cancel);
    return () => preference.removeEventListener("change", cancel);
  }, { scope: body, dependencies: [active, duration, step], revertOnUpdate: true });
}
