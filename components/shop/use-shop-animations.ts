"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useLenis } from "@/components/landing/lenis-context";
import {
  landingScrollTrigger,
  LANDING_SCRUB,
  LANDING_SCROLLER,
} from "@/components/landing/landing-scroll-config";
import {
  BIORING_EASE_OUT,
  BIORING_DURATION,
} from "@/components/landing/bioring-motion";

gsap.registerPlugin(ScrollTrigger, SplitText);

const batchDefaults = {
  start: "top 88%",
  scroller: LANDING_SCROLLER,
  fastScrollEnd: true,
  once: true,
} as const;

export const useShopAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
) => {
  const lenis = useLenis();

  useGSAP(
    () => {
      if (!lenis) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(
          [
            ".hero-bg-image",
            ".hero-title-split",
            ".hero-subtitle",
            ".hero-cta",
            ".product-card",
            ".section-heading-split",
            ".shop-fade-up",
            ".feature-item",
            ".testimonial-card",
          ],
          { clearProps: "all", autoAlpha: 1, y: 0, scale: 1, rotateY: 0 },
        );
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const heroBg = containerRef.current?.querySelector(".hero-bg-image");
        if (heroBg) {
          gsap.fromTo(
            heroBg,
            { scale: 1.08, autoAlpha: 0 },
            {
              scale: 1,
              autoAlpha: 1,
              duration: BIORING_DURATION.slow,
              ease: BIORING_EASE_OUT,
              force3D: true,
            },
          );
        }

        const heroTitle = containerRef.current?.querySelector(".hero-title-split");
        if (heroTitle) {
          const split = new SplitText(heroTitle, {
            type: "lines",
            linesClass: "overflow-hidden block",
          });
          gsap.set(heroTitle, { visibility: "visible" });
          gsap.fromTo(
            split.lines,
            { yPercent: 105, autoAlpha: 0 },
            {
              yPercent: 0,
              autoAlpha: 1,
              duration: BIORING_DURATION.medium,
              ease: BIORING_EASE_OUT,
              stagger: 0.14,
              delay: 0.15,
              force3D: true,
            },
          );
        }

        gsap.fromTo(
          ".hero-subtitle",
          { y: 16, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: BIORING_DURATION.fast,
            ease: BIORING_EASE_OUT,
            stagger: 0.08,
            delay: 0.45,
            force3D: true,
          },
        );

        gsap.set(".hero-cta", { visibility: "visible" });
        gsap.fromTo(
          ".hero-cta",
          { y: 12, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.55,
            ease: BIORING_EASE_OUT,
            stagger: 0.08,
            delay: 0.65,
            force3D: true,
          },
        );

        gsap.set(".product-card", { autoAlpha: 0, y: 36, force3D: true });
        ScrollTrigger.batch(".product-card", {
          ...batchDefaults,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: BIORING_DURATION.fast,
              ease: BIORING_EASE_OUT,
              stagger: 0.1,
              overwrite: true,
              force3D: true,
            });
          },
          once: true,
        });

        gsap.utils.toArray<HTMLElement>(".section-heading-split").forEach((heading) => {
          gsap.fromTo(
            heading,
            { y: 28, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: BIORING_DURATION.medium,
              ease: BIORING_EASE_OUT,
              force3D: true,
              scrollTrigger: landingScrollTrigger({
                trigger: heading,
                start: "top 86%",
                toggleActions: "play none none none",
              }),
            },
          );
        });

        gsap.set(".shop-fade-up", { autoAlpha: 0, y: 24, force3D: true });
        ScrollTrigger.batch(".shop-fade-up", {
          ...batchDefaults,
          start: "top 90%",
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.55,
              ease: BIORING_EASE_OUT,
              stagger: 0.06,
              overwrite: true,
              force3D: true,
            });
          },
          once: true,
        });

        const featuresSection = containerRef.current?.querySelector(".features-section");
        if (featuresSection) {
          gsap.fromTo(
            ".feature-item",
            { y: 20, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.55,
              stagger: 0.07,
              ease: BIORING_EASE_OUT,
              force3D: true,
              scrollTrigger: landingScrollTrigger({
                trigger: featuresSection,
                start: "top 78%",
                toggleActions: "play none none none",
              }),
            },
          );
        }

        gsap.set(".testimonial-card", { autoAlpha: 0, y: 28, force3D: true });
        ScrollTrigger.batch(".testimonial-card", {
          ...batchDefaults,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: BIORING_DURATION.fast,
              ease: BIORING_EASE_OUT,
              stagger: 0.12,
              overwrite: true,
              force3D: true,
            });
          },
          once: true,
        });

        const ctaSection = containerRef.current?.querySelector(".shop-cta");
        if (ctaSection) {
          gsap.to(".cta-bg-element", {
            y: -48,
            ease: "none",
            force3D: true,
            scrollTrigger: landingScrollTrigger({
              trigger: ctaSection,
              start: "top bottom",
              end: "bottom top",
              scrub: LANDING_SCRUB.smooth,
            }),
          });
        }
      });

      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [lenis], revertOnUpdate: true },
  );
};

export const useMagneticEffect = (
  buttonRef: React.RefObject<HTMLElement | null>,
  strength: number = 0.28,
) => {
  useGSAP(
    () => {
      const button = buttonRef.current;
      if (!button) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reducedMotion) return;

      const xTo = gsap.quickTo(button, "x", { duration: 0.35, ease: "power3.out" });
      const yTo = gsap.quickTo(button, "y", { duration: 0.35, ease: "power3.out" });

      const handleMouseMove = (e: MouseEvent) => {
        const rect = button.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        xTo((e.clientX - centerX) * strength);
        yTo((e.clientY - centerY) * strength);
      };

      const handleMouseLeave = () => {
        xTo(0);
        yTo(0);
      };

      button.addEventListener("mousemove", handleMouseMove, { passive: true });
      button.addEventListener("mouseleave", handleMouseLeave);

      return () => {
        button.removeEventListener("mousemove", handleMouseMove);
        button.removeEventListener("mouseleave", handleMouseLeave);
        gsap.set(button, { clearProps: "transform" });
      };
    },
    { dependencies: [buttonRef] },
  );
};
