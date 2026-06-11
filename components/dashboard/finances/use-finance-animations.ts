"use client";

import { useRef, useCallback } from "react";
import {
  gsap,
  useGSAP,
  SplitText,
  ScrambleTextPlugin,
  CustomEase,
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
  drawer: "power3.inOut",
};

const DURATION = {
  fast: 0.3,
  normal: 0.5,
  slow: 0.7,
  entrance: 0.8,
  counter: 1.2,
};

const STAGGER = {
  tight: 0.06,
  normal: 0.1,
  relaxed: 0.14,
  rows: 0.04,
};

const CHARS_CURRENCY = "0123456789₫,.";

// ============================================================================
// OVERVIEW PAGE ANIMATIONS
// ============================================================================
export function useFinanceOverviewAnimations(
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const hasPlayed = useRef(false);

  useGSAP(
    () => {
      if (!containerRef.current || hasPlayed.current) return;
      if (prefersReducedMotion()) {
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

      // 1. Header actions fade in
      const headerActions = ctx.querySelector(".finance-header-actions");
      if (headerActions) {
        tl.from(headerActions, {
          opacity: 0,
          y: -10,
          duration: DURATION.fast,
        });
      }

      // 2. Metric cards — staggered entrance with scale
      const metricCards = ctx.querySelectorAll(".finance-metric-card");
      if (metricCards.length) {
        tl.from(
          metricCards,
          {
            opacity: 0,
            y: 30,
            scale: 0.95,
            stagger: STAGGER.tight,
            duration: DURATION.normal,
            ease: EASE.luxury,
          },
          "-=0.15"
        );
      }

      // 3. Metric value countUp via ScrambleText
      const metricValues = ctx.querySelectorAll(".finance-metric-value");
      metricValues.forEach((el) => {
        const finalText = el.textContent || "";
        tl.to(
          el,
          {
            duration: DURATION.counter,
            scrambleText: {
              text: finalText,
              chars: CHARS_CURRENCY,
              revealDelay: 0.3,
              speed: 0.35,
            },
          },
          "-=0.8"
        );
      });

      // 4. Charts entrance
      const charts = ctx.querySelectorAll(".finance-chart");
      if (charts.length) {
        tl.from(
          charts,
          {
            opacity: 0,
            y: 24,
            scale: 0.98,
            stagger: STAGGER.normal,
            duration: DURATION.slow,
            ease: EASE.luxury,
          },
          "-=0.6"
        );
      }
    },
    { scope: containerRef, dependencies: [] }
  );
}

// ============================================================================
// TRANSACTIONS PAGE ANIMATIONS
// ============================================================================
export function useFinanceTransactionsAnimations(
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const hasPlayed = useRef(false);

  useGSAP(
    () => {
      if (!containerRef.current || hasPlayed.current) return;
      if (prefersReducedMotion()) {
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

      // 1. Toolbar entrance
      const toolbar = ctx.querySelector(".finance-toolbar");
      if (toolbar) {
        tl.from(toolbar, {
          opacity: 0,
          y: -12,
          duration: DURATION.fast,
        });
      }

      // 2. Table header
      const tableHeader = ctx.querySelector(".finance-table-header");
      if (tableHeader) {
        tl.from(
          tableHeader,
          {
            opacity: 0,
            y: 8,
            duration: DURATION.fast,
          },
          "-=0.2"
        );
      }

      // 3. Table rows — staggered cascade from bottom
      const rows = ctx.querySelectorAll(".finance-table-row");
      if (rows.length) {
        tl.from(
          rows,
          {
            opacity: 0,
            y: 16,
            stagger: STAGGER.rows,
            duration: DURATION.fast,
            ease: EASE.smooth,
          },
          "-=0.15"
        );
      }
    },
    { scope: containerRef, dependencies: [] }
  );

  // Re-animate rows when data changes
  const animateRowsEntrance = useCallback(
    (container: HTMLElement | null) => {
      if (!container || prefersReducedMotion()) return;
      const rows = container.querySelectorAll(".finance-table-row");
      if (rows.length) {
        gsap.from(rows, {
          opacity: 0,
          y: 16,
          stagger: STAGGER.rows,
          duration: DURATION.fast,
          ease: EASE.smooth,
        });
      }
    },
    []
  );

  return { animateRowsEntrance };
}



// ============================================================================
// DRAWER ANIMATION (Physics-based)
// ============================================================================
export function useDrawerAnimations() {
  const { contextSafe } = useGSAP();

  const animateDrawerIn = contextSafe((drawerEl: HTMLElement | null) => {
    if (!drawerEl || prefersReducedMotion()) return;

    const sections = drawerEl.querySelectorAll(".drawer-section");
    const timeline = drawerEl.querySelector(".drawer-timeline");

    // Stagger in drawer sections
    if (sections.length) {
      gsap.from(sections, {
        opacity: 0,
        y: 20,
        stagger: STAGGER.tight,
        duration: DURATION.fast,
        ease: EASE.smooth,
        delay: 0.15,
      });
    }

    // Timeline dots pulse
    if (timeline) {
      const dots = timeline.querySelectorAll(".timeline-dot");
      gsap.from(dots, {
        scale: 0,
        opacity: 0,
        stagger: STAGGER.normal,
        duration: DURATION.fast,
        ease: EASE.bounce,
        delay: 0.3,
      });
    }
  });

  return { animateDrawerIn };
}

// ============================================================================
// BUTTON MICRO-INTERACTIONS
// ============================================================================
export function useButtonAnimations() {
  const { contextSafe } = useGSAP();

  const handleButtonHover = contextSafe((el: HTMLElement, enter: boolean) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, {
      scale: enter ? 1.03 : 1,
      duration: 0.15,
      ease: EASE.smooth,
    });
  });

  const handleButtonPress = contextSafe((el: HTMLElement) => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(
      el,
      { scale: 0.97 },
      { scale: 1, duration: 0.2, ease: EASE.bounce }
    );
  });

  return { handleButtonHover, handleButtonPress };
}
