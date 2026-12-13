"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { motionTiming } from "@/lib/motion";

export function CustomerStateMotion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", (context) => {
      const frame = requestAnimationFrame(() => context.add(() => {
        if (element.closest("[data-route-content]")?.getAnimations().some(({ playState }) => playState === "running")) return;
        gsap.from(element.querySelectorAll("[data-state-part]"), {
          opacity: .92, duration: motionTiming.fast / 1000, ease: "power1.out", clearProps: "opacity",
        });
      }));
      return () => cancelAnimationFrame(frame);
    });
    return () => motion.revert();
  }, { scope: root });

  return <div ref={root} className={className} data-customer-state="editorial">{children}</div>;
}
