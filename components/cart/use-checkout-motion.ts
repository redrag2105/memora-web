"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export function useCheckoutMotion(stage: string, enabled = true) {
  const region = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const element = region.current;
    if (!enabled || !element || (stage === "cart" && element.closest("[data-route-covered]"))) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(element, { opacity: 0.84, y: 7, duration: 0.26, ease: "power2.out",
        overwrite: "auto", clearProps: "opacity,transform" });
    });
    return () => media.revert();
  }, { scope: region, dependencies: [stage, enabled], revertOnUpdate: true });
  return region;
}
