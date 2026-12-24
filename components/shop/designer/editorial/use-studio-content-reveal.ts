"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { motionEasing, reducedMotionQuery } from "@/lib/motion";

export function useStudioContentReveal(body: RefObject<HTMLDivElement | null>, step: string, active = true) {
  const visibleStep = useRef<string>(undefined);
  useLayoutEffect(() => {
    const previous = visibleStep.current;
    visibleStep.current = active ? step : undefined;
    const region = body.current;
    const preference = window.matchMedia(reducedMotionQuery);
    if (!region || !active || !previous || previous === step || preference.matches) return;
    const motion = region.animate([{ opacity: .86, translate: "0 4px" }, { opacity: 1, translate: "0 0" }],
      { duration: 240, easing: motionEasing.enter });
    const cancel = () => motion.cancel();
    preference.addEventListener("change", cancel);
    return () => {
      preference.removeEventListener("change", cancel);
      cancel();
    };
  }, [active, body, step]);
}
