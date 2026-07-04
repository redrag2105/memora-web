"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { landingScrollTrigger, LANDING_SCRUB, LANDING_CURSOR_DESKTOP } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";
import {
  BIORING_EASE_OUT,
  BIORING_EASE_SCROLL,
  BIORING_DURATION,
} from "./bioring-motion";

gsap.registerPlugin(ScrollTrigger);

const setIndexActive = (index: HTMLElement, active: boolean) => {
  index.classList.toggle("promo-step-index--active", active);
};

export function useSectionProcessAnimations(
  sectionRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(section.querySelectorAll(".promo-step, .promo-journey-head *, .biometric-touch-panel *"), {
          clearProps: "all",
          autoAlpha: 1,
          y: 0,
          x: 0,
          scale: 1,
          clipPath: "none",
        });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const track = section.querySelector<HTMLElement>(".promo-journey-track");
        const head = section.querySelector<HTMLElement>(".promo-journey-head");

        if (!track) return;

        const cursorDesktop = window.matchMedia(LANDING_CURSOR_DESKTOP);

        // ── Biometric Touch · 02 ──
        const biometricPanel = section.querySelector<HTMLElement>(".biometric-touch-panel");
        if (biometricPanel) {
          const touchCopy = biometricPanel.querySelector<HTMLElement>(".biometric-touch-copy");
          const touchFrame = biometricPanel.querySelector<HTMLElement>(".biometric-touch-frame");
          const touchImg = biometricPanel.querySelector<HTMLElement>(".biometric-touch-img-inner");
          const touchScan = biometricPanel.querySelector<HTMLElement>(".biometric-touch-scan");
          const touchRing = biometricPanel.querySelector<HTMLElement>(".biometric-touch-ring");
          const touchItems = gsap.utils.toArray<HTMLElement>(
            ".biometric-touch-item",
            biometricPanel,
          );

          const bioTl = gsap.timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: biometricPanel,
              start: "top 78%",
              toggleActions: "play none none none",
            }),
          });

          if (touchCopy) {
            const touchLabel = touchCopy.querySelector<HTMLElement>(".biometric-touch-label");
            if (touchLabel) {
              bioTl.fromTo(
                touchLabel,
                { autoAlpha: 0, y: 12 },
                { autoAlpha: 1, y: 0, duration: 0.6, ease: BIORING_EASE_OUT },
              );
            }
            bioTl.fromTo(
              touchCopy,
              { autoAlpha: 0, y: 28 },
              { autoAlpha: 1, y: 0, duration: BIORING_DURATION.medium, ease: BIORING_EASE_OUT },
              touchLabel ? "-=0.35" : 0,
            );
          }

          if (!cursorDesktop.matches && touchFrame) {
            gsap.set(touchFrame, { clipPath: "inset(0% 100% 0% 0% round 18px)" });
            bioTl.fromTo(
              touchFrame,
              { autoAlpha: 0, x: 40 },
              {
                autoAlpha: 1,
                x: 0,
                clipPath: "inset(0% 0% 0% 0% round 18px)",
                duration: BIORING_DURATION.slow,
                ease: BIORING_EASE_SCROLL,
              },
              "-=0.55",
            );
          }

          if (touchItems.length) {
            bioTl.fromTo(
              touchItems,
              { autoAlpha: 0, x: -16 },
              {
                autoAlpha: 1,
                x: 0,
                duration: 0.75,
                stagger: 0.12,
                ease: BIORING_EASE_OUT,
              },
              "-=0.5",
            );
          }

          if (!cursorDesktop.matches && touchImg) {
            gsap.fromTo(
              touchImg,
              { scale: 1.16, yPercent: -6, force3D: true },
              {
                scale: 1.04,
                yPercent: 6,
                ease: "none",
                scrollTrigger: landingScrollTrigger({
                  trigger: biometricPanel,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: LANDING_SCRUB.smooth,
                }),
              },
            );
          }

          if (!cursorDesktop.matches && touchScan) {
            gsap.fromTo(
              touchScan,
              { yPercent: 0, autoAlpha: 0.35, force3D: true },
              {
                yPercent: 420,
                autoAlpha: 0.85,
                ease: "none",
                scrollTrigger: landingScrollTrigger({
                  trigger: biometricPanel,
                  start: "top 70%",
                  end: "bottom 30%",
                  scrub: LANDING_SCRUB.smooth,
                }),
              },
            );
          }

          if (!cursorDesktop.matches && touchRing) {
            gsap.fromTo(
              touchRing,
              { scale: 0.6, autoAlpha: 0, force3D: true },
              {
                scale: 2.4,
                autoAlpha: 0.55,
                ease: "none",
                scrollTrigger: landingScrollTrigger({
                  trigger: biometricPanel,
                  start: "top 65%",
                  end: "bottom 35%",
                  scrub: LANDING_SCRUB.luxury,
                }),
              },
            );
          }
        }

        // ── Header ──
        if (head) {
          const line = head.querySelector<HTMLElement>(".promo-head-line");
          const label = head.querySelector<HTMLElement>(".promo-head-label");
          const title = head.querySelector<HTMLElement>(".promo-head-title");

          const headTl = gsap.timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: head,
              start: "top 85%",
              toggleActions: "play none none none",
            }),
          });

          if (label) {
            headTl.fromTo(
              label,
              { autoAlpha: 0, y: 14 },
              { autoAlpha: 1, y: 0, duration: 0.65, ease: BIORING_EASE_OUT },
            );
          }
          if (title) {
            headTl.fromTo(
              title,
              { autoAlpha: 0, y: 28 },
              {
                autoAlpha: 1,
                y: 0,
                duration: BIORING_DURATION.medium,
                ease: BIORING_EASE_OUT,
              },
              "-=0.3",
            );
          }
          if (line) {
            headTl.fromTo(
              line,
              { scaleX: 0 },
              { scaleX: 1, duration: 1, ease: BIORING_EASE_SCROLL },
              "-=0.45",
            );
          }
        }

        const steps = gsap.utils.toArray<HTMLElement>(".promo-step", section);

        steps.forEach((step) => {
          const visual = step.querySelector<HTMLElement>(".promo-step-visual");
          const imgInner = step.querySelector<HTMLElement>(".promo-step-img-inner");
          const copy = step.querySelector<HTMLElement>(".promo-step-copy");
          const index = step.querySelector<HTMLElement>(".promo-step-index");

          // ── Step enter ──
          const stepTl = gsap.timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: step,
              start: "top 82%",
              toggleActions: "play none none reverse",
            }),
          });

          if (index) {
            stepTl.fromTo(
              index,
              { autoAlpha: 0, scale: 0.5 },
              { autoAlpha: 1, scale: 1, duration: 0.5, ease: BIORING_EASE_OUT, force3D: true },
            );
          }

          if (visual && !cursorDesktop.matches) {
            gsap.set(visual, { clipPath: "inset(0% 0% 100% 0% round 18px)" });
            stepTl.fromTo(
              visual,
              { autoAlpha: 0, y: 28, force3D: true },
              {
                autoAlpha: 1,
                y: 0,
                clipPath: "inset(0% 0% 0% 0% round 18px)",
                duration: BIORING_DURATION.slow,
                ease: BIORING_EASE_SCROLL,
              },
              "-=0.15",
            );
          }

          if (copy) {
            stepTl.fromTo(
              copy,
              { autoAlpha: 0, y: 32, force3D: true },
              { autoAlpha: 1, y: 0, duration: BIORING_DURATION.medium, ease: BIORING_EASE_OUT },
              visual && !cursorDesktop.matches ? "-=0.65" : "-=0.15",
            );
          }

          if (imgInner && !cursorDesktop.matches) {
            gsap.fromTo(
              imgInner,
              { yPercent: -10, scale: 1.1, force3D: true },
              {
                yPercent: 10,
                scale: 1.02,
                ease: "none",
                scrollTrigger: landingScrollTrigger({
                  trigger: step,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: LANDING_SCRUB.smooth,
                }),
              },
            );
          }

          if (index) {
            ScrollTrigger.create({
              ...landingScrollTrigger({
                trigger: step,
                start: "top 55%",
                end: "bottom 45%",
                toggleActions: "play reverse play reverse",
              }),
              onEnter: () => setIndexActive(index, true),
              onLeave: () => setIndexActive(index, false),
              onEnterBack: () => setIndexActive(index, true),
              onLeaveBack: () => setIndexActive(index, false),
            });
          }
        });

        requestAnimationFrame(() => ScrollTrigger.refresh());
      });

      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
