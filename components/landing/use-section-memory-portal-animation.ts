"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { landingScrollTrigger } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";

gsap.registerPlugin(ScrollTrigger);

export function useSectionMemoryPortalAnimation(
  sectionRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const visual = section.querySelector<HTMLElement>(
        ".memory-portal-visual",
      );
      const core = section.querySelector<HTMLElement>(".memory-portal-core");
      const ring = section.querySelector<HTMLElement>(".memory-portal-ring");
      const aura = section.querySelector<HTMLElement>(".memory-ring-aura");
      const text = section.querySelector<HTMLElement>(".memory-portal-text");
      const textTrack = section.querySelector<HTMLElement>(
        ".memory-portal-text-track",
      );
      const processEcho = section.querySelector<HTMLElement>(
        ".memory-process-echo",
      );
      const whiteWash =
        section.querySelector<HTMLElement>(".memory-white-wash");
      const exitGlow = section.querySelector<HTMLElement>(".memory-exit-glow");
      const canvasStage =
        section.querySelector<HTMLElement>(".memory-canvas-stage");
      const nullableTargets = [
        visual,
        core,
        ring,
        aura,
        text,
        textTrack,
        processEcho,
        whiteWash,
        exitGlow,
        canvasStage,
      ].filter(Boolean);

      if (!visual || !core || !ring || !text || !textTrack) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(nullableTargets, { clearProps: "all" });
        gsap.set(core, { opacity: 1 });
        gsap.set(text, { opacity: 1 });
        gsap.set(canvasStage, { autoAlpha: 1, pointerEvents: "auto" });
        section.classList.add("memory-canvas-ready");
        return () => section.classList.remove("memory-canvas-ready");
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(visual, {
          scale: 0.78,
          rotationX: 0,
          z: 0,
          transformOrigin: "50% 50%",
        });
        gsap.set(core, {
          autoAlpha: 0,
          scale: 0.86,
          transformOrigin: "50% 50%",
        });
        gsap.set(ring, {
          scale: 1,
          rotation: 0,
          filter: "drop-shadow(0 34px 70px rgba(0,0,0,0.42))",
          transformOrigin: "50% 50%",
        });
        gsap.set(aura, { autoAlpha: 0, scale: 0.72 });
        gsap.set(text, { autoAlpha: 0 });
        gsap.set(textTrack, { xPercent: 48 });
        gsap.set(whiteWash, { autoAlpha: 0 });
        gsap.set(exitGlow, { autoAlpha: 0 });
        gsap.set(canvasStage, {
          autoAlpha: 0,
          pointerEvents: "none",
          scale: 1.025,
        });

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: landingScrollTrigger({
            trigger: section,
            start: "top top",
            end: () => `+=${window.innerHeight * 2.2}`,
            scrub: 1.15,
            refreshPriority: -3,
            onLeaveBack: () => {
              section.classList.remove("memory-canvas-ready");
            },
          }),
        });

        timeline
          .to(visual, { scale: 1.02, duration: 0.2 }, 0)
          .to(aura, { autoAlpha: 1, scale: 1.14, duration: 0.22 }, 0.06)
          .to(ring, { rotation: 360, duration: 0.72 }, 0.06)
          .to(core, { autoAlpha: 1, scale: 1, duration: 0.16 }, 0.2)
          .to(visual, { scale: 1.72, z: 130, duration: 0.54 }, 0.18)
          .to(text, { autoAlpha: 1, duration: 0.08 }, 0.26)
          .to(textTrack, { xPercent: -66, duration: 0.5 }, 0.26)
          .to(text, { autoAlpha: 0, duration: 0.08 }, 0.7)
          .to(visual, { scale: 5.9, z: 340, duration: 0.22 }, 0.72)
          .to(core, { scale: 1.14, duration: 0.18 }, 0.74)
          .to(whiteWash, { autoAlpha: 1, duration: 0.16 }, 0.74)
          .to(processEcho, { autoAlpha: 0, duration: 0.16 }, 0.76)
          .to(exitGlow, { autoAlpha: 1, duration: 0.16 }, 0.76)
          .to(ring, { autoAlpha: 0, duration: 0.12 }, 0.78)
          .to(canvasStage, { autoAlpha: 1, scale: 1, duration: 0.22 }, 0.8)
          .set(canvasStage, { pointerEvents: "auto" }, 1.02);

        timeline.eventCallback("onUpdate", () => {
          section.classList.toggle(
            "memory-canvas-ready",
            timeline.progress() >= 0.999,
          );
        });

        requestAnimationFrame(() => ScrollTrigger.refresh());

      });

      return () => {
        section.classList.remove("memory-canvas-ready");
        mm.revert();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
