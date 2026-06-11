"use client";

import { useRef, useCallback, useEffect } from "react";
import {
  gsap,
  useGSAP,
  Flip,
  Observer,
  SCRAMBLE_CHARS_SENSOR,
  SCRAMBLE_CHARS_NUMERIC,
} from "@/lib/gsap-setup";

// ============================================================================
// BRAND CONSTANTS - OrchidPal Theme Synchronization
// ============================================================================
const ORCHID_MAIN = "#9f5f80";
const ORCHID_DEEP = "#582c4d";

// ============================================================================
// 1. FLIP ENTRANCE - Hardware Module Slot-In Animation
// ============================================================================

/**
 * Hook for animating product rows like hardware modules sliding into an IoT chassis
 * Uses GSAP Flip plugin for seamless state transitions with "chassis-slot" easing
 */
export const useFlipEntranceAnimation = (
  containerRef: React.RefObject<HTMLElement | null>,
  dataCount: number = 0
) => {
  const hasAnimated = useRef(false);
  const animationFrameRef = useRef<number | null>(null);

  useGSAP(
    () => {
      if (hasAnimated.current || dataCount === 0) return;

      animationFrameRef.current = requestAnimationFrame(() => {
        const rows = containerRef.current?.querySelectorAll(".product-row");
        if (!rows || rows.length === 0) return;

        hasAnimated.current = true;

        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        if (prefersReducedMotion) {
          gsap.set(rows, { autoAlpha: 1, y: 0 });
          return;
        }

        // Capture initial state for Flip animation
        const state = Flip.getState(rows);

        // Set final positions
        gsap.set(rows, { autoAlpha: 1, y: 0 });

        // Animate FROM captured state with IoT chassis slot-in feel
        Flip.from(state, {
          duration: 0.6,
          ease: "chassis-slot",
          stagger: {
            each: 0.08,
            from: "start",
          },
          absolute: true,
          scale: true,
          onEnter: (elements) => {
            gsap.fromTo(
              elements,
              {
                autoAlpha: 0,
                y: -30,
                rotateX: -15,
                transformOrigin: "top center",
              },
              {
                autoAlpha: 1,
                y: 0,
                rotateX: 0,
                duration: 0.5,
                ease: "machined",
                stagger: 0.06,
              }
            );
          },
        });
      });

      return () => {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
      };
    },
    { scope: containerRef, dependencies: [dataCount] }
  );

  const resetAnimation = useCallback(() => {
    hasAnimated.current = false;
  }, []);

  return { resetAnimation };
};

// Legacy alias for backward compatibility
export const useProductTableAnimation = useFlipEntranceAnimation;

// ============================================================================
// 2. DRAWSVG TECHNICAL OUTLINES - Precision Border Tracing
// ============================================================================

/**
 * Hook for tracing technical 1px borders with DrawSVG
 * Creates a "machined" reveal effect on container load
 */
export const useDrawSVGBorder = (
  containerRef: React.RefObject<HTMLElement | null>,
  pathRef: React.RefObject<SVGPathElement | null>,
  shouldAnimate: boolean = true
) => {
  const hasAnimated = useRef(false);

  useGSAP(
    () => {
      if (!shouldAnimate || hasAnimated.current || !pathRef.current) return;

      hasAnimated.current = true;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (prefersReducedMotion) {
        gsap.set(pathRef.current, { drawSVG: "100%" });
        return;
      }

      // Set initial state - path invisible
      gsap.set(pathRef.current, { drawSVG: "0%" });

      // Trace border with expo.out for professional machined feel
      gsap.to(pathRef.current, {
        drawSVG: "100%",
        duration: 1.2,
        ease: "expo.out",
        delay: 0.3,
      });
    },
    { scope: containerRef, dependencies: [shouldAnimate] }
  );

  const resetBorder = useCallback(() => {
    hasAnimated.current = false;
    if (pathRef.current) {
      gsap.set(pathRef.current, { drawSVG: "0%" });
    }
  }, [pathRef]);

  return { resetBorder };
};

// ============================================================================
// 3. SCRAMBLETEXT DATA UPDATES - Sensor Processing Effect
// ============================================================================

/**
 * Hook for ScrambleText effect on data updates
 * Mimics real-time sensor data processing on IoT dashboard
 */
export const useScrambleTextUpdate = () => {
  const { contextSafe } = useGSAP();

  // Scramble effect for status text changes
  const scrambleStatus = contextSafe(
    (element: HTMLElement, newText: string, onComplete?: () => void) => {
      gsap.to(element, {
        duration: 0.5,
        scrambleText: {
          text: newText,
          chars: SCRAMBLE_CHARS_SENSOR,
          revealDelay: 0.3,
          speed: 0.4,
        },
        ease: "none",
        onComplete,
      });
    }
  );

  // Scramble effect for numeric values (stock, price)
  const scrambleNumber = contextSafe(
    (
      element: HTMLElement,
      newValue: number,
      prefix: string = "",
      decimals: number = 0,
      onComplete?: () => void
    ) => {
      const formattedValue =
        prefix + newValue.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

      gsap.to(element, {
        duration: 0.4,
        scrambleText: {
          text: formattedValue,
          chars: SCRAMBLE_CHARS_NUMERIC,
          revealDelay: 0.2,
          speed: 0.6,
        },
        ease: "none",
        onComplete,
      });
    }
  );

  return { scrambleStatus, scrambleNumber };
};

// ============================================================================
// 4. CUSTOMWIGGLE MICRO-VIBRATIONS - Haptic Alert Feedback
// ============================================================================

/**
 * Hook for haptic-style micro-vibrations on alerts
 * Uses CustomWiggle for subtle tactile feedback feel
 */
export const useHapticWiggle = () => {
  const { contextSafe } = useGSAP();

  // Quick haptic pulse for interactions
  const triggerHaptic = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      x: 2,
      duration: 0.4,
      ease: "haptic",
      clearProps: "x",
    });
  });

  // Alert wiggle for low stock or errors
  const triggerAlertWiggle = contextSafe((element: HTMLElement) => {
    const tl = gsap.timeline();

    tl.to(element, {
      x: 3,
      duration: 0.5,
      ease: "alert-pulse",
    }).to(element, {
      x: 0,
      duration: 0.2,
      ease: "power2.out",
      clearProps: "x",
    });

    return tl;
  });

  // Continuous micro-vibration for active warnings
  const startContinuousVibration = contextSafe((element: HTMLElement) => {
    return gsap.to(element, {
      x: 1,
      duration: 0.15,
      ease: "haptic",
      repeat: -1,
      yoyo: true,
    });
  });

  return { triggerHaptic, triggerAlertWiggle, startContinuousVibration };
};

// ============================================================================
// 5. OBSERVER 3D PARALLAX TILT - Premium Hardware Depth
// ============================================================================

/**
 * Hook for Observer-based 3D parallax tilt effect
 * Makes product modules feel like tangible hardware objects
 */
export const useObserver3DTilt = (
  containerRef: React.RefObject<HTMLElement | null>,
  options: {
    maxTiltX?: number;
    maxTiltY?: number;
    perspective?: number;
    scale?: number;
    enabled?: boolean;
  } = {}
) => {
  const {
    maxTiltX = 5,
    maxTiltY = 5,
    perspective = 1000,
    scale = 1.02,
    enabled = true,
  } = options;

  const observerRef = useRef<Observer | null>(null);
  const isHovering = useRef(false);

  useEffect(() => {
    if (!containerRef.current || !enabled) return;

    const element = containerRef.current;

    // Set perspective on element for 3D effect
    gsap.set(element, {
      transformPerspective: perspective,
      transformStyle: "preserve-3d",
    });

    // Create Observer for pointer tracking
    observerRef.current = Observer.create({
      target: element,
      type: "pointer",
      onMove: (self) => {
        if (!isHovering.current) return;

        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        // Calculate tilt based on pointer position relative to center
        const deltaX = ((self.x ?? 0) - centerX) / (rect.width / 2);
        const deltaY = ((self.y ?? 0) - centerY) / (rect.height / 2);

        gsap.to(element, {
          rotateY: deltaX * maxTiltX,
          rotateX: -deltaY * maxTiltY,
          duration: 0.3,
          ease: "power2.out",
          overwrite: "auto",
        });
      },
      onHover: () => {
        isHovering.current = true;
        gsap.to(element, {
          scale: scale,
          duration: 0.3,
          ease: "power2.out",
        });
      },
      onHoverEnd: () => {
        isHovering.current = false;
        gsap.to(element, {
          rotateX: 0,
          rotateY: 0,
          scale: 1,
          duration: 0.5,
          ease: "power3.out",
        });
      },
    });

    return () => {
      observerRef.current?.kill();
    };
  }, [containerRef, maxTiltX, maxTiltY, perspective, scale, enabled]);

  return { observerRef };
};

// ============================================================================
// 6. LOW STOCK PULSE GLOW - Dynamic Alert Animation
// ============================================================================

/**
 * Hook for Low Stock Pulse Glow animation
 * - Triggers ONLY when hasLowStock is true (qty < 5)
 * - Rhythmic breathing glow using sine.inOut
 * - Uses OrchidPal brand color (#9f5f80)
 */
export const useLowStockPulseGlow = (
  buttonRef: React.RefObject<HTMLButtonElement | null>,
  hasLowStock: boolean
) => {
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (!buttonRef.current) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (hasLowStock && !prefersReducedMotion) {
      tweenRef.current?.kill();

      // Rhythmic breathing pulse - "heartbeat" for inventory alert
      tweenRef.current = gsap.to(buttonRef.current, {
        boxShadow: `0 0 0 2px rgba(159, 95, 128, 0.6), 0 0 16px 4px rgba(159, 95, 128, 0.4)`,
        duration: 1.5,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        force3D: true,
      });
    } else {
      tweenRef.current?.kill();
      if (buttonRef.current) {
        gsap.to(buttonRef.current, {
          boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.1)",
          duration: 0.3,
          ease: "power2.out",
        });
      }
    }

    return () => {
      tweenRef.current?.kill();
    };
  }, [hasLowStock, buttonRef]);
};

// ============================================================================
// 7. EMPTY STATE ANIMATION
// ============================================================================

/**
 * Hook for empty state fade-in animation
 */
export const useEmptyStateAnimation = (
  containerRef: React.RefObject<HTMLElement | null>,
  isEmpty: boolean
) => {
  useGSAP(
    () => {
      if (!isEmpty || !containerRef.current) return;

      const emptyState = containerRef.current.querySelector(".empty-state");
      if (!emptyState) return;

      gsap.fromTo(
        emptyState,
        { autoAlpha: 0, y: 10, scale: 0.98 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.35,
          ease: "power4.out",
          force3D: true,
        }
      );
    },
    { scope: containerRef, dependencies: [isEmpty] }
  );
};

// ============================================================================
// 8. ROW HOVER - IoT Hardware Highlight Effect
// ============================================================================

/**
 * Hook for row hover interactions - Thin border-glow effect
 * Uses orchid-main for brand consistency
 */
export const useProductRowHover = () => {
  const { contextSafe } = useGSAP();

  const handleRowEnter = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.to(element, {
      backgroundColor: "rgba(159, 95, 128, 0.03)", // Subtle orchid tint
      boxShadow: `inset 2px 0 0 0 ${ORCHID_MAIN}80, 0 0 0 1px rgba(159, 95, 128, 0.1)`,
      duration: 0.2,
      ease: "power2.out",
      force3D: true,
    });
  });

  const handleRowLeave = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.to(element, {
      backgroundColor: "transparent",
      boxShadow: "inset 0 0 0 0 transparent, 0 0 0 0 transparent",
      duration: 0.2,
      ease: "power2.out",
      force3D: true,
      clearProps: "backgroundColor,boxShadow",
    });
  });

  return { handleRowEnter, handleRowLeave };
};

// ============================================================================
// 9. INLINE EDIT ANIMATION - Feedback States
// ============================================================================

/**
 * Hook for inline edit feedback animations with ScrambleText integration
 */
export const useInlineEditAnimation = () => {
  const { contextSafe } = useGSAP();
  const { scrambleStatus } = useScrambleTextUpdate();

  // Saving state - subtle pulse
  const animateSaving = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      opacity: 0.6,
      scale: 0.98,
      duration: 0.15,
      ease: "power2.out",
    });
  });

  // Success state - orchid glow pulse
  const animateSuccess = contextSafe((element: HTMLElement) => {
    const tl = gsap.timeline();

    tl.to(element, {
      opacity: 1,
      scale: 1,
      duration: 0.15,
      ease: "power2.out",
    })
      .to(element, {
        boxShadow: `0 0 0 2px rgba(159, 95, 128, 0.4), 0 0 12px rgba(159, 95, 128, 0.3)`,
        duration: 0.2,
        ease: "power2.out",
      })
      .to(element, {
        boxShadow: "0 0 0 0 transparent, 0 0 0 transparent",
        duration: 0.4,
        ease: "power2.inOut",
        delay: 0.3,
      });

    return tl;
  });

  // Error state - haptic shake
  const animateError = contextSafe((element: HTMLElement) => {
    const tl = gsap.timeline();

    tl.to(element, {
      opacity: 1,
      scale: 1,
      duration: 0.1,
    })
      .to(element, { x: -4, duration: 0.08, ease: "power2.out" })
      .to(element, { x: 4, duration: 0.08, ease: "power2.out" })
      .to(element, { x: -2, duration: 0.06 })
      .to(element, {
        x: 0,
        boxShadow: "0 0 0 2px rgba(239, 68, 68, 0.4)",
        duration: 0.1,
      })
      .to(element, {
        boxShadow: "0 0 0 0 transparent",
        duration: 0.3,
        delay: 0.5,
      });

    return tl;
  });

  // Scramble update for status changes
  const animateStatusUpdate = contextSafe(
    (element: HTMLElement, newText: string, onComplete?: () => void) => {
      scrambleStatus(element, newText, onComplete);
    }
  );

  return { animateSaving, animateSuccess, animateError, animateStatusUpdate };
};

// ============================================================================
// 10. FLOATING ACTION BAR
// ============================================================================

/**
 * Hook for floating action bar animation
 */
export const useFloatingActionBar = () => {
  const { contextSafe } = useGSAP();

  const animateIn = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.fromTo(
      element,
      { y: 20, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.35,
        ease: "back.out(1.4)",
        force3D: true,
      }
    );
  });

  const animateOut = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.to(element, {
      y: 20,
      autoAlpha: 0,
      duration: 0.25,
      ease: "power2.in",
      force3D: true,
    });
  });

  return { animateIn, animateOut };
};

// ============================================================================
// 11. DRAWER/SHEET ANIMATION
// ============================================================================

/**
 * Hook for drawer/modal slide-in animation with IoT reveal
 */
export const useDrawerAnimation = () => {
  const { contextSafe } = useGSAP();

  const animateDrawerIn = contextSafe((element: HTMLElement) => {
    gsap.fromTo(
      element,
      { x: "100%", autoAlpha: 0 },
      {
        x: "0%",
        autoAlpha: 1,
        duration: 0.4,
        ease: "power4.out",
        force3D: true,
      }
    );
  });

  const animateDrawerOut = contextSafe((element: HTMLElement) => {
    return gsap.to(element, {
      x: "100%",
      autoAlpha: 0,
      duration: 0.3,
      ease: "power2.in",
      force3D: true,
    });
  });

  return { animateDrawerIn, animateDrawerOut };
};

// ============================================================================
// 12. IMAGE THUMBNAIL GLOW
// ============================================================================

/**
 * Hook for image thumbnail glow effect
 * Uses orchid-main (#9f5f80) for brand consistency
 */
export const useImageGlow = () => {
  const { contextSafe } = useGSAP();

  const addGlow = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      boxShadow: `0 0 8px 2px rgba(159, 95, 128, 0.25)`,
      duration: 0.3,
      ease: "power2.out",
    });
  });

  const removeGlow = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      boxShadow: "0 0 0 0 transparent",
      duration: 0.2,
      ease: "power2.out",
    });
  });

  return { addGlow, removeGlow };
};

// ============================================================================
// 13. ADD PRODUCT BUTTON - Theme-Synchronized Interactions
// ============================================================================

/**
 * Hook for Add Product button micro-interactions
 * - Hover: Subtle scale + thin orchid-main glow (#9f5f80)
 * - Click: Scale 0.97 with power4.out for tactile feedback
 * - Zero re-render: Uses refs + contextSafe pattern
 */
export const useAddProductButton = () => {
  const { contextSafe } = useGSAP();

  const handleHover = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.to(element, {
      scale: 1.02,
      boxShadow: `0 0 0 1px rgba(159, 95, 128, 0.6), 0 4px 12px -2px rgba(159, 95, 128, 0.3)`,
      duration: 0.2,
      ease: "power3.out",
      force3D: true,
    });
  });

  const handleLeave = contextSafe((element: HTMLElement) => {
    gsap.killTweensOf(element);
    gsap.to(element, {
      scale: 1,
      boxShadow: "0 0 0 0 transparent, 0 1px 2px 0 rgba(0, 0, 0, 0.05)",
      duration: 0.2,
      ease: "power2.out",
      force3D: true,
    });
  });

  const handlePress = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      scale: 0.97,
      duration: 0.1,
      ease: "power4.out",
      force3D: true,
    });
  });

  const handleRelease = contextSafe((element: HTMLElement) => {
    gsap.to(element, {
      scale: 1,
      duration: 0.15,
      ease: "power4.out",
      force3D: true,
    });
  });

  return { handleHover, handleLeave, handlePress, handleRelease };
};
