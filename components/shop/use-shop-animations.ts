"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";

// Register all plugins
gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

// Create signature "bloom" ease - mimics a flower blooming motion
CustomEase.create(
  "bloom",
  "M0,0 C0.14,0 0.242,0.438 0.272,0.561 0.313,0.728 0.354,0.963 0.362,1 0.37,0.985 0.414,0.873 0.455,0.811 0.51,0.726 0.573,0.753 0.586,0.762 0.662,0.812 0.719,0.981 0.726,0.998 0.788,0.914 0.84,0.936 0.859,0.95 0.878,0.964 0.897,0.985 0.911,0.998 0.922,0.994 0.939,0.984 0.954,0.984 0.969,0.984 1,1 1,1",
);

// Create premium motion curves
CustomEase.create(
  "growthEase",
  "M0,0 C0.126,0.382 0.282,0.674 0.44,0.822 0.632,1.002 0.818,1 1,1",
);
CustomEase.create("revealEase", "M0,0 C0.25,0.1 0.25,1 1,1");

export const useShopAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
) => {
  useGSAP(
    () => {
      const ctx = gsap.context(() => {
        // ==========================================
        // 1. HERO - Background Scale Down Animation
        // ==========================================
        const heroBg = document.querySelector(".hero-bg-image");
        if (heroBg) {
          gsap.fromTo(
            heroBg,
            { scale: 1.5, opacity: 0 },
            {
              scale: 1,
              opacity: 1,
              duration: 2.5,
              ease: "power2.out",
            },
          );
        }

        // ==========================================
        // 2. HERO - SplitText Character Reveal (Faster, no jiggle)
        // ==========================================
        const heroTitle = document.querySelector(".hero-title-split");
        if (heroTitle) {
          const split = new SplitText(heroTitle, {
            type: "chars,words,lines",
            linesClass: "overflow-hidden",
          });

          gsap.set(heroTitle, { visibility: "visible" });

          gsap.fromTo(
            split.chars,
            {
              yPercent: 100,
              opacity: 0,
            },
            {
              yPercent: 0,
              opacity: 1,
              duration: 0.8,
              ease: "power3.out",
              stagger: {
                amount: 0.4,
                from: "start",
              },
              delay: 0.3,
            },
          );
        }

        // Hero subtitle fade in (faster)
        gsap.fromTo(
          ".hero-subtitle",
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            ease: "power2.out",
            delay: 0.6,
          },
        );

        // Hero CTA buttons (faster, smoother - no flickering)
        gsap.set(".hero-cta", { visibility: "visible" });
        gsap.fromTo(
          ".hero-cta",
          { y: 15, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            ease: "power2.out",
            delay: 0.8,
            stagger: 0.1,
          },
        );

        // ==========================================
        // 4. SECTION HEADINGS - Text Reveal (Faster, smoother)
        // ==========================================
        const sectionHeadings = gsap.utils.toArray<HTMLElement>(
          ".section-heading-split",
        );
        sectionHeadings.forEach((heading) => {
          const split = new SplitText(heading, {
            type: "lines,words",
            linesClass: "overflow-hidden pb-1",
          });

          gsap.fromTo(
            split.words,
            { yPercent: 100, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration: 0.7,
              ease: "power3.out",
              stagger: 0.02,
              scrollTrigger: {
                trigger: heading,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
        });

        // ==========================================
        // 5. FADE UP ELEMENTS (Faster)
        // ==========================================
        gsap.utils.toArray<HTMLElement>(".shop-fade-up").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 30, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: "power2.out",
              scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
        });

        // ==========================================
        // 6. FEATURES STAGGER (Faster)
        // ==========================================
        gsap.fromTo(
          ".feature-item",
          { y: 25, opacity: 0, scale: 0.98 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.5,
            stagger: 0.08,
            ease: "power2.out",
            scrollTrigger: {
              trigger: ".features-section",
              start: "top 70%",
              toggleActions: "play none none reverse",
            },
          },
        );

        // ==========================================
        // 7. PRICING CARDS - Bloom Effect
        // ==========================================
        gsap.fromTo(
          ".pricing-card",
          {
            y: 60,
            opacity: 0,
            scale: 0.9,
            rotateX: 15,
          },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            rotateX: 0,
            duration: 1.2,
            stagger: 0.2,
            ease: "bloom",
            scrollTrigger: {
              trigger: ".pricing-section",
              start: "top 70%",
              toggleActions: "play none none reverse",
            },
          },
        );

        // ==========================================
        // 8. CTA PARALLAX
        // ==========================================
        const ctaSection = document.querySelector(".shop-cta");
        if (ctaSection) {
          gsap.to(".cta-bg-element", {
            y: -100,
            ease: "none",
            scrollTrigger: {
              trigger: ctaSection,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          });
        }

        // ==========================================
        // 9. TESTIMONIALS - Smooth Scroll Sync
        // ==========================================
        gsap.utils
          .toArray<HTMLElement>(".testimonial-card")
          .forEach((card, i) => {
            gsap.fromTo(
              card,
              {
                y: 80,
                opacity: 0,
                rotateY: i % 2 === 0 ? -10 : 10,
              },
              {
                y: 0,
                opacity: 1,
                rotateY: 0,
                duration: 1,
                ease: "growthEase",
                scrollTrigger: {
                  trigger: card,
                  start: "top 85%",
                  end: "top 50%",
                  scrub: 1,
                },
              },
            );
          });
      }, containerRef);

      return () => ctx.revert();
    },
    { scope: containerRef, dependencies: [] },
  );
};

// ==========================================
// MAGNETIC BUTTON - quickSetter for 60fps
// ==========================================
export const useMagneticEffect = (
  buttonRef: React.RefObject<HTMLElement | null>,
  strength: number = 0.35,
) => {
  useGSAP(
    () => {
      const button = buttonRef.current;
      if (!button) return;

      // quickSetter for maximum performance
      const xTo = gsap.quickTo(button, "x", {
        duration: 0.4,
        ease: "power3.out",
      });
      const yTo = gsap.quickTo(button, "y", {
        duration: 0.4,
        ease: "power3.out",
      });

      const handleMouseMove = (e: MouseEvent) => {
        const rect = button.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const deltaX = (e.clientX - centerX) * strength;
        const deltaY = (e.clientY - centerY) * strength;

        xTo(deltaX);
        yTo(deltaY);
      };

      const handleMouseLeave = () => {
        gsap.to(button, {
          x: 0,
          y: 0,
          duration: 0.7,
          ease: "elastic.out(1.2, 0.4)",
        });
      };

      // Add will-change for GPU acceleration
      button.style.willChange = "transform";

      button.addEventListener("mousemove", handleMouseMove);
      button.addEventListener("mouseleave", handleMouseLeave);

      return () => {
        button.style.willChange = "auto";
        button.removeEventListener("mousemove", handleMouseMove);
        button.removeEventListener("mouseleave", handleMouseLeave);
      };
    },
    { dependencies: [buttonRef] },
  );
};

