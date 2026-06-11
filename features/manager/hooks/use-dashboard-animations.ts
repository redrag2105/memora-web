"use client";

import { useRef, useCallback } from "react";
import {
  gsap,
  useGSAP,
  SplitText,
  Flip,
  ScrollTrigger,
  ScrambleTextPlugin,
  prefersReducedMotion,
} from "@/lib/gsap-setup";

// ============================================================================
// ANIMATION CONSTANTS
// ============================================================================
const EASE = {
  luxury: "power4.out",
  smooth: "power3.out",
  snap: "power2.inOut",
  bounce: "back.out(1.2)",
};

const DURATION = {
  fast: 0.3,
  normal: 0.5,
  slow: 0.7,
  entrance: 0.8,
};

const STAGGER = {
  tight: 0.06,
  normal: 0.1,
  relaxed: 0.14,
};

// Scramble character sets
const CHARS_CURRENCY = "0123456789$,.";
const CHARS_NUMERIC = "0123456789,";

// ============================================================================
// MAIN HOOK
// ============================================================================
export function useDashboardAnimations(
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const masterTl = useRef<gsap.core.Timeline | null>(null);
  const hasPlayed = useRef(false);

  // ──────────────────────────────────────────────────────────────────────────
  // Master entrance animation — runs once on mount
  // ──────────────────────────────────────────────────────────────────────────
  useGSAP(
    () => {
      if (!containerRef.current || hasPlayed.current) return;
      if (prefersReducedMotion()) {
        // Instantly show everything
        gsap.set(containerRef.current.querySelectorAll(".anim-entrance"), {
          opacity: 1,
          y: 0,
        });
        return;
      }

      hasPlayed.current = true;
      const ctx = containerRef.current;

      const tl = gsap.timeline({
        defaults: { ease: EASE.luxury, duration: DURATION.normal },
      });
      masterTl.current = tl;

      // 1. Greeting title — SplitText char reveal
      const titleEl = ctx.querySelector(".dash-title");
      if (titleEl) {
        const split = new SplitText(titleEl, {
          type: "chars,words",
        });
        tl.from(split.chars, {
          opacity: 0,
          y: 14,
          rotateX: -40,
          stagger: 0.025,
          duration: DURATION.slow,
          ease: EASE.luxury,
          onComplete: () => {
            split.revert();
          },
        });
      }

      // 2. Subtitle fade in
      tl.from(
        ctx.querySelector(".dash-subtitle"),
        {
          opacity: 0,
          y: 8,
          duration: DURATION.fast,
        },
        "-=0.4"
      );

      // 3. Stat cards — staggered entrance
      const statCards = ctx.querySelectorAll(".stat-card");
      if (statCards.length) {
        tl.from(
          statCards,
          {
            opacity: 0,
            y: 24,
            scale: 0.97,
            stagger: STAGGER.tight,
            duration: DURATION.normal,
            ease: EASE.luxury,
          },
          "-=0.25"
        );
      }

      // 4. Stat value countUp via ScrambleText
      const statValues = ctx.querySelectorAll(".stat-value");
      statValues.forEach((el) => {
        const finalText = el.textContent || "";
        const isRevenue = finalText.includes("$");
        tl.to(
          el,
          {
            duration: 0.8,
            scrambleText: {
              text: finalText,
              chars: isRevenue ? CHARS_CURRENCY : CHARS_NUMERIC,
              revealDelay: 0.3,
              speed: 0.4,
            },
          },
          "-=0.6"
        );
      });

      // 5. Tab list entrance
      tl.from(
        ctx.querySelector(".dash-tabs"),
        {
          opacity: 0,
          y: 12,
          duration: DURATION.fast,
        },
        "-=0.5"
      );

      // 6. Main content area
      tl.from(
        ctx.querySelector(".dash-content"),
        {
          opacity: 0,
          y: 16,
          duration: DURATION.normal,
        },
        "-=0.3"
      );
    },
    { scope: containerRef, dependencies: [] }
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Tab switch animation
  // ──────────────────────────────────────────────────────────────────────────
  const animateTabChange = useCallback(
    (contentRef: HTMLElement | null) => {
      if (!contentRef || prefersReducedMotion()) return;

      gsap.fromTo(
        contentRef,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: DURATION.fast,
          ease: EASE.smooth,
        }
      );
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Staggered list entrance (for tables, activity feeds)
  // ──────────────────────────────────────────────────────────────────────────
  const animateListEntrance = useCallback(
    (items: NodeListOf<Element> | Element[]) => {
      if (prefersReducedMotion()) return;

      gsap.from(items, {
        opacity: 0,
        y: 16,
        stagger: STAGGER.tight,
        duration: DURATION.fast,
        ease: EASE.smooth,
      });
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Chart container entrance
  // ──────────────────────────────────────────────────────────────────────────
  const animateChartEntrance = useCallback(
    (chartEl: HTMLElement | null) => {
      if (!chartEl || prefersReducedMotion()) return;

      gsap.from(chartEl, {
        opacity: 0,
        y: 20,
        scale: 0.98,
        duration: DURATION.slow,
        ease: EASE.luxury,
      });
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Flip-based item removal (for content review approve/reject)
  // ──────────────────────────────────────────────────────────────────────────
  const animateFlipRemove = useCallback(
    (
      containerEl: HTMLElement | null,
      removedEl: HTMLElement | null,
      onComplete?: () => void
    ) => {
      if (!containerEl || !removedEl) {
        onComplete?.();
        return;
      }

      if (prefersReducedMotion()) {
        onComplete?.();
        return;
      }

      // Capture Flip state before DOM change
      const state = Flip.getState(
        containerEl.querySelectorAll(".flip-item")
      );

      // Animate the removed element out
      gsap.to(removedEl, {
        opacity: 0,
        scale: 0.95,
        x: -20,
        duration: DURATION.fast,
        ease: EASE.snap,
        onComplete: () => {
          onComplete?.();
          // Animate remaining items into new positions
          requestAnimationFrame(() => {
            const remaining =
              containerEl.querySelectorAll(".flip-item");
            if (remaining.length) {
              Flip.from(state, {
                targets: remaining,
                duration: DURATION.fast,
                ease: EASE.smooth,
                stagger: 0.03,
              });
            }
          });
        },
      });
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Skeleton exit
  // ──────────────────────────────────────────────────────────────────────────
  const animateSkeletonExit = useCallback(
    (skeletonEl: HTMLElement | null, onComplete?: () => void) => {
      if (!skeletonEl) {
        onComplete?.();
        return;
      }
      if (prefersReducedMotion()) {
        onComplete?.();
        return;
      }

      gsap.to(skeletonEl, {
        opacity: 0,
        scale: 0.98,
        duration: DURATION.fast,
        ease: EASE.smooth,
        onComplete,
      });
    },
    []
  );

  return {
    animateTabChange,
    animateListEntrance,
    animateChartEntrance,
    animateFlipRemove,
    animateSkeletonExit,
  };
}
