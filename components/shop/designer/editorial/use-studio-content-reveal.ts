"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { motionEasing, motionTiming, reducedMotionQuery } from "@/lib/motion";

export function useStudioContentReveal(body: RefObject<HTMLElement | null>, step: string, active = true, duration: number = motionTiming.normal) {
  const visibleStep = useRef<string>(undefined);
  useLayoutEffect(() => {
    const previous = visibleStep.current;
    visibleStep.current = active ? step : undefined;
    const region = body.current;
    const preference = window.matchMedia(reducedMotionQuery);
    if (!region || !active || !previous || previous === step || preference.matches) return;
    const motion = region.animate([{ opacity: .87 }, { opacity: 1 }],
      { duration, easing: motionEasing.enter });
    const cancel = () => motion.cancel();
    preference.addEventListener("change", cancel);
    return () => {
      preference.removeEventListener("change", cancel);
      cancel();
    };
  }, [active, body, duration, step]);
}
