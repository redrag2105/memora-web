"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

export function CustomerStateMotion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", (context) => {
      const frame = requestAnimationFrame(() => context.add(() => {
        if (element.closest("[data-route-content]")?.getAnimations().some(({ playState }) => playState === "running")) return;
        const timeline = gsap.timeline({ defaults: { ease: "power2.out", clearProps: "opacity,transform" } });
        const parts = [
          ["illustration", 6, 0.28, 0],
          ["heading", 4, 0.22, 0.01],
          ["description", 0, 0.20, 0.02],
          ["actions", 3, 0.22, 0.03],
        ] as const;
        for (const [part, y, duration, start] of parts) {
          const target = element.querySelector(`[data-state-part="${part}"]`);
          if (target) timeline.from(target, { opacity: 0, y, duration }, start);
        }
      }));
      return () => cancelAnimationFrame(frame);
    });
    return () => motion.revert();
  }, { scope: root });

  return <div ref={root} className={className} data-customer-state="editorial">{children}</div>;
}
