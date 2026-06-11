"use client";

import { useRef, useEffect, useCallback } from "react";
import {
  gsap,
  useGSAP,
  Flip,
  ScrambleTextPlugin,
  SplitText,
  CustomEase,
} from "@/lib/gsap-setup";
import { SCRAMBLE_CHARS_NUMERIC } from "@/lib/gsap-setup";
import {
  EASES,
  TIMING,
  prefersReducedMotion,
} from "@/components/dashboard/use-dashboard-animations";

// Order-specific ease additions (extend shared set)
const ORDER_EASES = {
  ...EASES,
  flip: "power2.inOut",
  machined: "machined",
} as const;

// ============================================================================
// PAGE ENTRANCE ANIMATION
// Orchestrated reveal: header → stats → filters → table
// ============================================================================
export const useOrderPageEntrance = (
  headerRef: React.RefObject<HTMLElement | null>,
  statsRef: React.RefObject<HTMLElement | null>,
  filtersRef: React.RefObject<HTMLElement | null>,
  tableRef: React.RefObject<HTMLElement | null>
) => {
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    if (prefersReducedMotion()) {
      [headerRef, statsRef, filtersRef, tableRef].forEach((ref) => {
        if (ref.current) gsap.set(ref.current, { autoAlpha: 1 });
        const inner = ref.current?.querySelectorAll(".metric-card, .filter-element, .order-row");
        if (inner?.length) gsap.set(inner, { autoAlpha: 1 });
      });
      return;
    }

    const tl = gsap.timeline({ delay: TIMING.delay.initial });

    // 1. Header entrance
    if (headerRef.current) {
      const title = headerRef.current.querySelector(".page-title");
      const desc = headerRef.current.querySelector(".page-description");
      const actions = headerRef.current.querySelectorAll(".header-action");

      if (title) {
        tl.fromTo(
          title,
          { autoAlpha: 0, y: 14, filter: "blur(4px)" },
          {
            autoAlpha: 1,
            y: 0,
            filter: "blur(0px)",
            duration: TIMING.duration.normal,
            ease: EASES.out,
            force3D: true,
          }
        );
      }
      if (desc) {
        tl.fromTo(
          desc,
          { autoAlpha: 0, y: 8 },
          { autoAlpha: 1, y: 0, duration: TIMING.duration.fast, ease: EASES.out },
          "-=0.2"
        );
      }
      if (actions.length) {
        tl.fromTo(
          actions,
          { autoAlpha: 0, y: 6, scale: 0.97 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: TIMING.duration.fast,
            ease: EASES.out,
            stagger: TIMING.stagger.fast,
            force3D: true,
          },
          "-=0.15"
        );
      }
    }

    // 2. Stats cards
    if (statsRef.current) {
      const cards = statsRef.current.querySelectorAll(".metric-card");
      if (cards.length) {
        tl.fromTo(
          cards,
          { autoAlpha: 0, y: 24, scale: 0.98 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: TIMING.duration.entrance,
            ease: EASES.out,
            stagger: TIMING.stagger.normal,
            force3D: true,
          },
          "-=0.15"
        );
      }
    }

    // 3. Filter bar
    if (filtersRef.current) {
      const filterItems = filtersRef.current.querySelectorAll(".filter-element > *");
      if (filterItems.length) {
        tl.fromTo(
          filterItems,
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            y: 0,
            duration: TIMING.duration.fast,
            ease: EASES.out,
            stagger: TIMING.stagger.fast,
          },
          "-=0.3"
        );
      }
    }

    // 4. Table entrance
    if (tableRef.current) {
      tl.fromTo(
        tableRef.current,
        { autoAlpha: 0, y: 16 },
        {
          autoAlpha: 1,
          y: 0,
          duration: TIMING.duration.normal,
          ease: EASES.out,
          force3D: true,
        },
        "-=0.2"
      );
    }

    return () => {
      tl.kill();
    };
  }, [headerRef, statsRef, filtersRef, tableRef]);
};

// ============================================================================
// STATS COUNTER ANIMATION
// Premium count-up for stat values
// ============================================================================
export const useOrderStatsCounter = (
  containerRef: React.RefObject<HTMLElement | null>
) => {
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current || !containerRef.current) return;
    hasAnimated.current = true;

    if (prefersReducedMotion()) return;

    const statValues = containerRef.current.querySelectorAll<HTMLElement>(".stat-value");
    statValues.forEach((el) => {
      const finalText = el.getAttribute("data-value") || el.textContent || "0";
      const numericPart = parseFloat(finalText.replace(/[^0-9.]/g, "")) || 0;
      const prefix = finalText.match(/^[^0-9]*/)?.[0] || "";
      const hasDecimals = finalText.includes(".");
      const decimals = hasDecimals ? 2 : 0;

      const obj = { value: 0 };
      gsap.to(obj, {
        value: numericPart,
        duration: 1.4,
        ease: EASES.out,
        delay: 0.5,
        onUpdate: () => {
          el.textContent = `${prefix}${obj.value.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })}`;
        },
      });
    });
  }, [containerRef]);
};

// ============================================================================
// TABLE FLIP SORT ANIMATION
// FLIP-based sort with flushSync + useLayoutEffect pattern
// ============================================================================
export const useOrderTableFlip = (gridRef: React.RefObject<HTMLElement | null>) => {
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | null>(null);
  const isAnimatingRef = useRef(false);
  const flipAnimationIdRef = useRef(0);

  const captureFlipState = useCallback(() => {
    if (!gridRef.current || isAnimatingRef.current) return false;

    if (prefersReducedMotion()) return false;

    const rows = gridRef.current.querySelectorAll("[data-flip-id]");
    if (rows.length > 0) {
      rows.forEach((row) => {
        gsap.killTweensOf(row);
        gsap.set(row, { clearProps: "all" });
      });
      flipStateRef.current = Flip.getState(rows, {
        props: "opacity",
        simple: true,
      });
      flipTriggerRef.current = "sort";
      flipAnimationIdRef.current += 1;
      return true;
    }
    return false;
  }, [gridRef]);

  const executeFlip = useCallback(() => {
    const storedState = flipStateRef.current;
    const storedTrigger = flipTriggerRef.current;
    const storedId = flipAnimationIdRef.current;

    // Clear refs synchronously for StrictMode
    if (storedTrigger === "sort") {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
    }

    if (!storedState || !gridRef.current || storedTrigger !== "sort") return;

    const rows = gridRef.current.querySelectorAll("[data-flip-id]");
    if (rows.length === 0) return;

    isAnimatingRef.current = true;

    Flip.from(storedState, {
      targets: rows,
      duration: TIMING.duration.normal,
      ease: ORDER_EASES.flip,
      absolute: true,
      onComplete: () => {
        if (flipAnimationIdRef.current === storedId) {
          isAnimatingRef.current = false;
        }
      },
    });
  }, [gridRef]);

  return { captureFlipState, executeFlip, isAnimatingRef };
};

// ============================================================================
// ROW EXPAND ANIMATION
// Controlled height/opacity reveal for inline order details
// ============================================================================
export const useOrderRowExpand = () => {
  const expand = useCallback((element: HTMLElement) => {
    if (prefersReducedMotion()) {
      gsap.set(element, { height: "auto", autoAlpha: 1 });
      return;
    }

    gsap.killTweensOf(element);

    // Set to auto height to measure
    gsap.set(element, { height: "auto", autoAlpha: 1 });
    const autoHeight = element.offsetHeight;

    // Animate from 0
    gsap.fromTo(
      element,
      { height: 0, autoAlpha: 0 },
      {
        height: autoHeight,
        autoAlpha: 1,
        duration: TIMING.duration.fast,
        ease: EASES.out,
        force3D: true,
        onComplete: () => {
          gsap.set(element, { height: "auto" });
        },
      }
    );

    // Stagger detail items inside
    const items = element.querySelectorAll(".detail-item");
    if (items.length) {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 8 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.25,
          ease: EASES.out,
          stagger: TIMING.stagger.fast,
          delay: 0.1,
          force3D: true,
        }
      );
    }
  }, []);

  const collapse = useCallback((element: HTMLElement, onComplete?: () => void) => {
    if (prefersReducedMotion()) {
      gsap.set(element, { height: 0, autoAlpha: 0 });
      onComplete?.();
      return;
    }

    gsap.killTweensOf(element);
    gsap.to(element, {
      height: 0,
      autoAlpha: 0,
      duration: 0.2,
      ease: "power2.in",
      force3D: true,
      onComplete,
    });
  }, []);

  return { expand, collapse };
};

// ============================================================================
// DETAIL MODAL ANIMATION
// Scale + fade entrance with SplitText order ID
// ============================================================================
export const useOrderDetailModal = (
  contentRef: React.RefObject<HTMLElement | null>,
  isOpen: boolean
) => {
  const splitInstanceRef = useRef<SplitText | null>(null);

  useEffect(() => {
    if (!isOpen || !contentRef.current) return;

    if (prefersReducedMotion()) {
      gsap.set(contentRef.current, { autoAlpha: 1 });
      return;
    }

    const el = contentRef.current;
    const tl = gsap.timeline();

    // Modal entrance
    tl.fromTo(
      el,
      { autoAlpha: 0, scale: 0.95, y: -8 },
      {
        autoAlpha: 1,
        scale: 1,
        y: 0,
        duration: 0.35,
        ease: EASES.out,
        force3D: true,
      }
    );

    // SplitText on order ID title
    const orderTitle = el.querySelector(".order-modal-title");
    if (orderTitle) {
      splitInstanceRef.current = new SplitText(orderTitle as HTMLElement, {
        type: "chars",
        charsClass: "char",
      });
      const chars = splitInstanceRef.current.chars;
      gsap.set(chars, { autoAlpha: 0, y: 6 });
      tl.to(
        chars,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.3,
          ease: EASES.out,
          stagger: 0.02,
        },
        "-=0.15"
      );
    }

    // Stagger detail sections
    const sections = el.querySelectorAll(".modal-section");
    if (sections.length) {
      tl.fromTo(
        sections,
        { autoAlpha: 0, y: 12 },
        {
          autoAlpha: 1,
          y: 0,
          duration: TIMING.duration.fast,
          ease: EASES.out,
          stagger: TIMING.stagger.slow,
          force3D: true,
        },
        "-=0.2"
      );
    }

    return () => {
      tl.kill();
      if (splitInstanceRef.current) {
        splitInstanceRef.current.revert();
        splitInstanceRef.current = null;
      }
    };
  }, [isOpen, contentRef]);
};

// ============================================================================
// SKELETON SHIMMER ANIMATION
// Premium branded pulse - NOT default shimmer
// ============================================================================
export const useOrderSkeletonShimmer = (containerRef: React.RefObject<HTMLElement | null>) => {
  useEffect(() => {
    if (!containerRef.current) return;

    if (prefersReducedMotion()) return;

    const skeletons = containerRef.current.querySelectorAll(".skeleton-block");
    if (!skeletons.length) return;

    const tl = gsap.timeline({ repeat: -1, yoyo: true });

    tl.fromTo(
      skeletons,
      { autoAlpha: 0.35 },
      {
        autoAlpha: 0.7,
        duration: 1.5,
        ease: "sine.inOut",
        stagger: {
          each: 0.08,
          from: "start",
        },
      }
    );

    return () => {
      tl.kill();
    };
  }, [containerRef]);
};

// ============================================================================
// BULK ACTION BAR ANIMATION
// Slide-up entrance + ScrambleText count
// ============================================================================
export const useOrderBulkBar = (
  barRef: React.RefObject<HTMLElement | null>,
  countRef: React.RefObject<HTMLElement | null>,
  selectedCount: number,
  isVisible: boolean
) => {
  const isVisibleRef = useRef(false);
  const prevCountRef = useRef(selectedCount);

  // Visibility animation
  useEffect(() => {
    if (!barRef.current) return;
    const wasVisible = isVisibleRef.current;
    isVisibleRef.current = isVisible;

    if (isVisible && !wasVisible) {
      gsap.killTweensOf(barRef.current);
      gsap.set(barRef.current, { yPercent: 100, autoAlpha: 0 });
      gsap.to(barRef.current, {
        yPercent: 0,
        autoAlpha: 1,
        duration: TIMING.duration.instant,
        ease: EASES.out,
        force3D: true,
      });
    } else if (!isVisible && wasVisible) {
      gsap.killTweensOf(barRef.current);
      gsap.to(barRef.current, {
        yPercent: 100,
        autoAlpha: 0,
        duration: 0.12,
        ease: "power2.in",
        force3D: true,
      });
    }
  }, [isVisible, barRef]);

  // ScrambleText count update
  useEffect(() => {
    if (!countRef.current || selectedCount === prevCountRef.current) return;
    prevCountRef.current = selectedCount;

    if (prefersReducedMotion()) {
      countRef.current.textContent = String(selectedCount);
      return;
    }

    gsap.to(countRef.current, {
      duration: 0.35,
      scrambleText: {
        text: String(selectedCount),
        chars: SCRAMBLE_CHARS_NUMERIC,
        speed: 0.8,
      },
      ease: "none",
    });
  }, [selectedCount, countRef]);
};

// ============================================================================
// BUTTON PRESS ANIMATION
// ============================================================================
export const useButtonPress = () => {
  const press = useCallback((el: HTMLElement) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, { scale: 0.96, duration: 0.1, ease: "power2.out" });
  }, []);

  const release = useCallback((el: HTMLElement) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, { scale: 1, duration: 0.2, ease: "back.out(1.4)" });
  }, []);

  return { press, release };
};

// ============================================================================
// PAGINATION TRANSITION
// Smooth content fade when page changes
// ============================================================================
export const usePageTransition = (
  containerRef: React.RefObject<HTMLElement | null>
) => {
  const trigger = useCallback(() => {
    if (!containerRef.current || prefersReducedMotion()) return;

    const rows = containerRef.current.querySelectorAll(".order-row");
    if (!rows.length) return;

    gsap.fromTo(
      rows,
      { autoAlpha: 0, y: 8 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.25,
        ease: EASES.out,
        stagger: 0.02,
        force3D: true,
      }
    );
  }, [containerRef]);

  return { triggerPageTransition: trigger };
};

// Re-export shared constants + order-specific eases for external use
export { ORDER_EASES, EASES, TIMING };
