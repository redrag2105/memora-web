"use client";

import { useRef, useCallback, useEffect } from "react";
import {
  gsap,
  useGSAP,
  ScrollTrigger,
  SplitText,
} from "@/lib/gsap-setup";

// ============================================================================
// PREMIUM EASES - Using standard GSAP eases for refined motion
// ============================================================================
const EASES = {
  // Organic deceleration - smooth landing
  out: "power3.out",
  // Subtle bounce for micro-interactions  
  elastic: "back.out(1.2)",
  // Smooth entrance
  enter: "power2.out",
  // Glass morph - gentle
  glass: "expo.out",
};

// ============================================================================
// ANIMATION TIMING CONSTANTS
// ============================================================================
const TIMING = {
  stagger: {
    fast: 0.04,
    normal: 0.06,
    slow: 0.1,
  },
  duration: {
    instant: 0.15,
    fast: 0.3,
    normal: 0.5,
    slow: 0.8,
    entrance: 0.7,
  },
  delay: {
    initial: 0.1,
    stagger: 0.15,
    content: 0.25,
  },
};

// ============================================================================
// REDUCED MOTION CHECK
// ============================================================================
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ============================================================================
// SPLIT TEXT TITLE ANIMATION HOOK
// Premium staggered character reveal for page titles
// ============================================================================
export const useTitleSplitAnimation = (titleRef: React.RefObject<HTMLElement | null>) => {
  const splitInstance = useRef<SplitText | null>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current || !titleRef.current) return;
    
    const titleEl = titleRef.current;
    hasAnimated.current = true;

    if (prefersReducedMotion()) {
      gsap.set(titleEl, { autoAlpha: 1 });
      return;
    }

    // Create SplitText instance for character-level control
    splitInstance.current = new SplitText(titleEl, { 
      type: "chars,words",
      charsClass: "char",
      wordsClass: "word",
    });

    const chars = splitInstance.current.chars;

    // Set initial state
    gsap.set(titleEl, { autoAlpha: 1 });
    gsap.set(chars, { 
      autoAlpha: 0, 
      y: 12,
      rotateX: -40,
      transformOrigin: "50% 50% -20px",
    });

    // Premium staggered reveal - fluid not robotic
    gsap.to(chars, {
      autoAlpha: 1,
      y: 0,
      rotateX: 0,
      duration: TIMING.duration.normal,
      ease: EASES.out,
      stagger: {
        each: 0.02, // Ultra-refined per-character timing
        from: "start",
      },
      delay: TIMING.delay.initial,
      force3D: true,
    });

    // Cleanup
    return () => {
      if (splitInstance.current) {
        splitInstance.current.revert();
        splitInstance.current = null;
      }
    };
  }, [titleRef]);
};

// ============================================================================
// HEADER ENTRANCE ANIMATION HOOK
// Synchronized reveal with page content
// ============================================================================
export const useHeaderEntranceAnimation = (
  headerRef: React.RefObject<HTMLElement | null>,
  titleRef: React.RefObject<HTMLElement | null>,
  descriptionRef: React.RefObject<HTMLElement | null>
) => {
  const hasAnimated = useRef(false);

  useGSAP(
    () => {
      if (hasAnimated.current || !headerRef.current) return;
      hasAnimated.current = true;

      if (prefersReducedMotion()) {
        gsap.set(headerRef.current, { autoAlpha: 1 });
        return;
      }

      const tl = gsap.timeline();

      // Header bar entrance - subtle fade from top
      tl.fromTo(
        headerRef.current,
        { autoAlpha: 0, y: -8 },
        {
          autoAlpha: 1,
          y: 0,
          duration: TIMING.duration.fast,
          ease: EASES.out,
          force3D: true,
        }
      );

      // Staggered element reveal for header items
      const headerElements = headerRef.current.querySelectorAll(".header-element");
      if (headerElements.length) {
        tl.fromTo(
          headerElements,
          { autoAlpha: 0, y: 8 },
          {
            autoAlpha: 1,
            y: 0,
            duration: TIMING.duration.fast,
            ease: EASES.out,
            stagger: 0.08,
            force3D: true,
          },
          "-=0.25"
        );
      }

      // Description fade (title uses SplitText separately)
      if (descriptionRef?.current) {
        tl.fromTo(
          descriptionRef.current,
          { autoAlpha: 0, y: 6 },
          {
            autoAlpha: 1,
            y: 0,
            duration: TIMING.duration.fast,
            ease: EASES.out,
          },
          "-=0.15"
        );
      }
    },
    { scope: headerRef, dependencies: [] }
  );
};

// ============================================================================
// SEARCH BAR ANIMATION HOOK
// Focus/blur state transitions
// ============================================================================
export const useSearchBarAnimation = () => {
  const { contextSafe } = useGSAP();

  const handleSearchFocus = contextSafe((element: HTMLInputElement) => {
    if (prefersReducedMotion()) return;
    
    gsap.to(element, {
      width: 320,
      duration: 0.25,
      ease: "power2.out",
      force3D: true,
    });
  });

  const handleSearchBlur = contextSafe((element: HTMLInputElement) => {
    if (prefersReducedMotion()) return;
    
    gsap.to(element, {
      width: 256,
      duration: 0.2,
      ease: "power2.out",
      force3D: true,
    });
  });

  return { handleSearchFocus, handleSearchBlur };
};

// ============================================================================
// NOTIFICATION BELL ANIMATION HOOK
// Hover pulse and badge animation
// ============================================================================
export const useNotificationAnimation = () => {
  const { contextSafe } = useGSAP();

  const handleBellHover = contextSafe((element: HTMLElement) => {
    if (prefersReducedMotion()) return;
    
    gsap.to(element, {
      scale: 1.08,
      duration: 0.2,
      ease: "power2.out",
    });
  });

  const handleBellLeave = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      scale: 1,
      duration: 0.15,
      ease: "power2.out",
    });
  });

  // Badge pulse animation for new notifications
  const animateNotificationBadge = contextSafe((badge: HTMLElement | null) => {
    if (!badge || prefersReducedMotion()) return;

    gsap.fromTo(
      badge,
      { scale: 0.8, autoAlpha: 0 },
      {
        scale: 1,
        autoAlpha: 1,
        duration: 0.3,
        ease: "back.out(2)",
      }
    );
  });

  return { handleBellHover, handleBellLeave, animateNotificationBadge };
};

// ============================================================================
// USER AVATAR ANIMATION HOOK
// Click feedback and hover states
// ============================================================================
export const useAvatarAnimation = () => {
  const { contextSafe } = useGSAP();

  const handleAvatarClick = contextSafe((element: HTMLElement) => {
    if (prefersReducedMotion()) return;
    
    gsap.fromTo(
      element,
      { scale: 0.97 },
      {
        scale: 1,
        duration: 0.2,
        ease: "power2.out",
      }
    );
  });

  return { handleAvatarClick };
};

// ============================================================================
// DYNAMIC TITLE ANIMATION HOOK
// Animate title on route change with fade and slide
// ============================================================================
export const useDynamicTitleAnimation = (
  titleRef: React.RefObject<HTMLElement | null>,
  descriptionRef: React.RefObject<HTMLElement | null>,
  pathname: string
) => {
  const previousPathname = useRef<string>(pathname);
  const isFirstRender = useRef(true);
  const { contextSafe } = useGSAP();

  useEffect(() => {
    // Skip animation on first render (header entrance handles it)
    if (isFirstRender.current) {
      isFirstRender.current = false;
      previousPathname.current = pathname;
      return;
    }

    // Only animate if pathname actually changed
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    if (prefersReducedMotion()) return;

    const animateTransition = contextSafe(() => {
      const tl = gsap.timeline();
      
      // Exit animation for current title
      if (titleRef.current) {
        tl.to(titleRef.current, {
          autoAlpha: 0,
          y: -8,
          scale: 0.98,
          duration: 0.2,
          ease: "power2.in",
          force3D: true,
        });
      }
      
      if (descriptionRef.current) {
        tl.to(
          descriptionRef.current,
          {
            autoAlpha: 0,
            y: -4,
            duration: 0.15,
            ease: "power2.in",
          },
          "<"
        );
      }

      // Allow React to update content (next frame)
      tl.call(() => {
        // Entrance animation for new title
        if (titleRef.current) {
          gsap.fromTo(
            titleRef.current,
            { autoAlpha: 0, y: 12 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.35,
              ease: EASES.out,
              force3D: true,
            }
          );
        }

        if (descriptionRef.current) {
          gsap.fromTo(
            descriptionRef.current,
            { autoAlpha: 0, y: 8 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.3,
              ease: EASES.out,
              delay: 0.08,
            }
          );
        }
      }, [], "+=0.05");
    });

    animateTransition();
  }, [pathname, titleRef, descriptionRef, contextSafe]);
};

// ============================================================================
// STATS CARDS ANIMATION HOOK
// Elegant staggered entrance with number count-up
// ============================================================================
export const useStatsAnimation = (containerRef: React.RefObject<HTMLElement | null>) => {
  const hasAnimated = useRef(false);

  useGSAP(
    () => {
      if (hasAnimated.current || !containerRef.current) return;
      
      const statCards = containerRef.current.querySelectorAll(".stat-card");
      if (!statCards.length) return;

      hasAnimated.current = true;

      if (prefersReducedMotion()) {
        gsap.set(statCards, { autoAlpha: 1, y: 0 });
        return;
      }

      // Subtle staggered entrance - reduced from y:24 to y:12
      gsap.fromTo(
        statCards,
        { 
          autoAlpha: 0, 
          y: 12,
          scale: 0.99,
        },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: TIMING.duration.normal,
          ease: EASES.out,
          stagger: TIMING.stagger.fast,
          delay: TIMING.delay.initial,
          force3D: true,
        }
      );
    },
    { scope: containerRef, dependencies: [] }
  );
};

// ============================================================================
// GLASS CARD ENTRANCE ANIMATION
// DrawSVG-style border reveal with content fade
// ============================================================================
export const useGlassCardAnimation = (containerRef: React.RefObject<HTMLElement | null>) => {
  const hasAnimated = useRef(false);

  useGSAP(
    () => {
      if (hasAnimated.current || !containerRef.current) return;
      
      const cards = containerRef.current.querySelectorAll(".glass-card");
      if (!cards.length) return;

      hasAnimated.current = true;

      if (prefersReducedMotion()) {
        gsap.set(cards, { autoAlpha: 1 });
        return;
      }

      // Subtle staggered glass card entrance
      gsap.fromTo(
        cards,
        { 
          autoAlpha: 0, 
          y: 12,
          scale: 0.99,
        },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: TIMING.duration.normal,
          ease: EASES.glass,
          stagger: TIMING.stagger.normal,
          delay: TIMING.delay.content,
          force3D: true,
        }
      );
    },
    { scope: containerRef, dependencies: [] }
  );
};

// ============================================================================
// QUICK ACTIONS HOVER ANIMATION
// Subtle, elegant micro-interaction without glow
// ============================================================================
export const useQuickActionHover = () => {
  const { contextSafe } = useGSAP();

  const handleMouseEnter = contextSafe((element: HTMLElement, _accentColor: string) => {
    if (prefersReducedMotion()) return;
    
    // Kill any entrance animation to prevent blur conflict
    gsap.killTweensOf(element);
    
    // Ensure element is fully visible (fixes blur during entrance)
    gsap.set(element, { autoAlpha: 1, filter: "blur(0px)" });
    
    // Subtle lift without glow - elegant and refined
    gsap.to(element, {
      y: -2,
      scale: 1.01,
      boxShadow: "0 4px 12px -4px rgba(0, 0, 0, 0.1)",
      duration: TIMING.duration.fast,
      ease: EASES.out,
      force3D: true,
    });

    // Icon subtle scale
    const icon = element.querySelector(".action-icon");
    if (icon) {
      gsap.killTweensOf(icon);
      gsap.to(icon, {
        scale: 1.05,
        duration: TIMING.duration.fast,
        ease: EASES.out,
      });
    }
  });

  const handleMouseLeave = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    
    gsap.to(element, {
      y: 0,
      scale: 1,
      boxShadow: "none",
      duration: TIMING.duration.instant,
      ease: "power2.out",
      force3D: true,
      clearProps: "boxShadow",
    });

    const icon = element.querySelector(".action-icon");
    if (icon) {
      gsap.killTweensOf(icon);
      gsap.to(icon, {
        scale: 1,
        duration: TIMING.duration.instant,
        ease: "power2.out",
      });
    }
  });

  return { handleMouseEnter, handleMouseLeave };
};

// ============================================================================
// SIDEBAR ANIMATION HOOKS
// ============================================================================
export const useSidebarBrandingAnimation = () => {
  const { contextSafe } = useGSAP();

  const animateBrandingToggle = contextSafe(
    (element: HTMLElement | null, isExpanding: boolean) => {
      if (!element) return;
      
      gsap.killTweensOf(element);

      if (prefersReducedMotion()) {
        gsap.set(element, { 
          autoAlpha: isExpanding ? 1 : 0, 
          display: isExpanding ? "flex" : "none" 
        });
        return;
      }

      if (isExpanding) {
        gsap.fromTo(
          element,
          { autoAlpha: 0, scale: 0.95, display: "flex" },
          {
            autoAlpha: 1,
            scale: 1,
            duration: TIMING.duration.fast,
            ease: EASES.out,
            force3D: true,
          }
        );
      } else {
        gsap.to(element, {
          autoAlpha: 0,
          scale: 0.95,
          duration: TIMING.duration.instant,
          ease: "power2.in",
          force3D: true,
          onComplete: () => {
            gsap.set(element, { display: "none" });
          },
        });
      }
    }
  );

  const animateBrandingEntrance = contextSafe((element: HTMLElement | null) => {
    if (!element) return;

    if (prefersReducedMotion()) {
      gsap.set(element, { autoAlpha: 1, display: "flex" });
      return;
    }

    gsap.fromTo(
      element,
      { autoAlpha: 0, y: 8, display: "flex" },
      {
        autoAlpha: 1,
        y: 0,
        duration: TIMING.duration.normal,
        ease: EASES.out,
        delay: TIMING.delay.content,
        force3D: true,
      }
    );
  });

  return { animateBrandingToggle, animateBrandingEntrance };
};

export const useRoleAvatarAnimation = () => {
  const { contextSafe } = useGSAP();

  const animateRoleAvatarEntrance = contextSafe((element: HTMLElement | null) => {
    if (!element) return;

    if (prefersReducedMotion()) {
      gsap.set(element, { opacity: 1 });
      return;
    }

    gsap.killTweensOf(element);
    gsap.fromTo(
      element,
      { opacity: 0, scale: 0.95, x: -6 },
      {
        opacity: 1,
        scale: 1,
        x: 0,
        duration: TIMING.duration.fast,
        ease: EASES.out,
        force3D: true,
      }
    );
  });

  return { animateRoleAvatarEntrance };
};

// ============================================================================
// MASTER DASHBOARD ORCHESTRATOR
// Coordinates all dashboard animations with premium timing
// ============================================================================
export const useDashboardAnimations = (containerRef?: React.RefObject<HTMLElement | null>) => {
  const hasInitialized = useRef(false);
  const { contextSafe } = useGSAP({ scope: containerRef });

  useGSAP(
    () => {
      if (hasInitialized.current) return;
      hasInitialized.current = true;

      if (prefersReducedMotion()) return;

      // Dashboard cards entrance with ScrollTrigger batch
      ScrollTrigger.batch(".dashboard-card:not(.stat-card)", {
        onEnter: (elements) => {
          gsap.fromTo(
            elements,
            { 
              autoAlpha: 0, 
              y: 12,
            },
            {
              autoAlpha: 1,
              y: 0,
              duration: TIMING.duration.normal,
              ease: EASES.out,
              stagger: TIMING.stagger.fast,
              force3D: true,
            }
          );
        },
        once: true,
        start: "top 92%",
      });

      ScrollTrigger.refresh();
    },
    { scope: containerRef, dependencies: [] }
  );

  // Sidebar toggle animation with Flip-style transition
  const animateSidebarToggle = useCallback(
    (elements: NodeListOf<Element>, isExpanding: boolean) => {
      if (prefersReducedMotion() || !elements.length) return;

      contextSafe(() => {
        gsap.fromTo(
          elements,
          { 
            autoAlpha: isExpanding ? 0 : 1,
            x: isExpanding ? -8 : 0,
          },
          {
            autoAlpha: isExpanding ? 1 : 0,
            x: isExpanding ? 0 : -8,
            duration: TIMING.duration.fast,
            ease: EASES.out,
            stagger: TIMING.stagger.fast,
            force3D: true,
          }
        );
      })();
    },
    [contextSafe]
  );

  // Table row highlight on hover
  const triggerRowHighlight = useCallback(
    (element: HTMLElement) => {
      if (prefersReducedMotion()) return;
      
      contextSafe(() => {
        gsap.fromTo(
          element,
          { backgroundColor: "rgba(0,0,0,0)" },
          {
            backgroundColor: "rgba(20,40,29,0.02)",
            duration: 0.2,
            ease: "power2.out",
          }
        );
      })();
    },
    [contextSafe]
  );

  // Status badge update animation
  const triggerStatusUpdate = useCallback(
    (element: HTMLElement, _status: string) => {
      if (prefersReducedMotion()) return;
      
      contextSafe(() => {
        gsap.fromTo(
          element,
          { scale: 0.95, opacity: 0.8 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.25,
            ease: "back.out(1.5)",
          }
        );
      })();
    },
    [contextSafe]
  );

  return { animateSidebarToggle, triggerRowHighlight, triggerStatusUpdate };
};

// ============================================================================
// CHART ANIMATIONS
// Premium entrance for analytics components
// ============================================================================
export const useChartEntranceAnimation = (containerRef: React.RefObject<HTMLElement | null>) => {
  useGSAP(
    () => {
      if (!containerRef.current) return;

      const card = containerRef.current;
      const chartArea = card.querySelector("[data-slot='chart']");
      const title = card.querySelector(".chart-title");

      if (prefersReducedMotion()) {
        gsap.set([card, chartArea, title].filter(Boolean), { autoAlpha: 1 });
        return;
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: card,
          start: "top 90%",
          toggleActions: "play none none none",
        },
      });

      // Card entrance
      tl.fromTo(
        card,
        { autoAlpha: 0, y: 12 },
        {
          autoAlpha: 1,
          y: 0,
          duration: TIMING.duration.normal,
          ease: EASES.out,
          force3D: true,
        }
      );

      // Title
      if (title) {
        tl.fromTo(
          title,
          { autoAlpha: 0, y: 6 },
          {
            autoAlpha: 1,
            y: 0,
            duration: TIMING.duration.fast,
            ease: EASES.out,
          },
          "-=0.4"
        );
      }

      // Chart area
      if (chartArea) {
        tl.fromTo(
          chartArea,
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            duration: TIMING.duration.normal,
            ease: "power2.out",
          },
          "-=0.3"
        );
      }
    },
    { scope: containerRef, dependencies: [] }
  );
};

// ============================================================================
// NUMBER COUNTER ANIMATION
// Premium count-up for stat values
// ============================================================================
export const animateCounter = (
  element: HTMLElement,
  targetValue: number,
  prefix = "",
  decimals = 0
) => {
  if (prefersReducedMotion()) {
    element.textContent = `${prefix}${targetValue.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
    return;
  }

  const obj = { value: 0 };
  gsap.to(obj, {
    value: targetValue,
    duration: 1.4,
    ease: EASES.out,
    delay: 0.3,
    onUpdate: () => {
      element.textContent = `${prefix}${obj.value.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`;
    },
  });
};

// Export timing constants for consistent usage
export { TIMING, EASES, prefersReducedMotion };
