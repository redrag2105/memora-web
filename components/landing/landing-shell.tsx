"use client";

import { useRef } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import LandingOrchestrator from "@/components/landing/landing-orchestrator";
import { CustomCursor } from "@/components/landing/custom-cursor";
import { Navbar } from "@/components/ui/navbar";

export function LandingShell() {
  const shellRef = useRef<HTMLElement>(null);
  const curtainLeftRef = useRef<HTMLDivElement>(null);
  const curtainRightRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!curtainLeftRef.current || !curtainRightRef.current) {
        return;
      }

      const curtains = [curtainLeftRef.current, curtainRightRef.current];

      if (prefersReducedMotion()) {
        gsap.set(curtains, { autoAlpha: 0 });
        return;
      }

      gsap.set(curtains, { xPercent: 0, autoAlpha: 1 });

      const timeline = gsap.timeline({
        delay: 0.18,
        defaults: { ease: "power3.inOut" },
      });

      timeline
        .to(
          curtainLeftRef.current,
          {
            xPercent: -100,
            duration: 1.85,
          },
          0,
        )
        .to(
          curtainRightRef.current,
          {
            xPercent: 100,
            duration: 1.85,
          },
          0,
        )
        .set(curtains, { autoAlpha: 0 });
    },
    { scope: shellRef },
  );

  return (
    <main
      ref={shellRef}
      className="landing-custom-cursor relative min-h-screen overflow-x-clip bg-black"
    >
      <CustomCursor />
      <div className="relative min-h-screen">
        <Navbar />
        <LandingOrchestrator />
      </div>

      <div
        id="curtain-left"
        ref={curtainLeftRef}
        className="pointer-events-none fixed inset-0 z-[90] bg-black will-change-transform"
        style={{
          clipPath: "polygon(0 0, 65% 0, 35% 100%, 0 100%)",
          WebkitClipPath: "polygon(0 0, 65% 0, 35% 100%, 0 100%)",
        }}
        aria-hidden="true"
      />
      <div
        id="curtain-right"
        ref={curtainRightRef}
        className="pointer-events-none fixed inset-0 z-[90] bg-black will-change-transform"
        style={{
          clipPath: "polygon(65% 0, 100% 0, 100% 100%, 35% 100%)",
          WebkitClipPath: "polygon(65% 0, 100% 0, 100% 100%, 35% 100%)",
        }}
        aria-hidden="true"
      />
    </main>
  );
}
