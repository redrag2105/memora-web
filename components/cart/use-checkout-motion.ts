"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { motionTiming } from "@/lib/motion";
import type { CheckoutStage } from "./checkout-progress";

export function useCheckoutMotion(stage: CheckoutStage | "cart", enabled = true) {
  const region = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const element = region.current;
    if (!enabled || !element || (stage === "cart" && element.closest("[data-route-covered]"))) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const checkout = stage !== "cart";
      gsap.from(element, { opacity: checkout ? .84 : .94, ...(checkout && { y: 6 }),
        duration: checkout ? .22 : motionTiming.micro / 1000, ease: "power1.out",
        overwrite: "auto", clearProps: checkout ? "opacity,transform" : "opacity" });
    });
    return () => media.revert();
  }, { scope: region, dependencies: [stage, enabled], revertOnUpdate: true });
  return region;
}
