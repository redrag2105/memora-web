"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { motionTiming } from "@/lib/motion";

export function useCheckoutMotion(stage: string, enabled = true) {
  const region = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const element = region.current;
    if (!enabled || !element || (stage === "cart" && element.closest("[data-route-covered]"))) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(element, { opacity: .94, duration: motionTiming.micro / 1000, ease: "power1.out",
        overwrite: "auto", clearProps: "opacity" });
    });
    return () => media.revert();
  }, { scope: region, dependencies: [stage, enabled], revertOnUpdate: true });
  return region;
}
