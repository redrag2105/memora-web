"use client";

/**
 * GSAP Animation Utilities
 * ========================
 * Centralized utility functions for common animation patterns.
 * Import these instead of duplicating logic across animation hooks.
 */

import { gsap, prefersReducedMotion as checkReducedMotion } from "@/lib/gsap-setup";

// ============================================================================
// ACCESSIBILITY: Reduced Motion Check (re-export from gsap-setup)
// ============================================================================

/**
 * Check if user prefers reduced motion
 * Use this at the start of any animation to respect accessibility preferences
 */
export const prefersReducedMotion = checkReducedMotion;

/**
 * Skip animation if reduced motion is preferred, otherwise execute callback
 */
export const withReducedMotionCheck = <T>(
  animation: () => T,
  fallback?: () => void
): T | void => {
  if (prefersReducedMotion()) {
    fallback?.();
    return;
  }
  return animation();
};

// ============================================================================
// COUNTER ANIMATIONS
// ============================================================================

/**
 * Animate a numeric counter from 0 to target value
 * @param element - Target HTMLElement to animate
 * @param endValue - Final number to count to
 * @param duration - Animation duration in seconds
 * @param delay - Delay before starting (seconds)
 */
export const animateCounter = (
  element: HTMLElement,
  endValue: number,
  duration: number = 1.2,
  delay: number = 0.2
): gsap.core.Tween => {
  const obj = { value: 0 };
  return gsap.to(obj, {
    value: endValue,
    duration,
    ease: "power2.out",
    delay,
    onUpdate: () => {
      element.textContent = Math.round(obj.value).toLocaleString();
    },
  });
};

/**
 * Animate a currency value with prefix (e.g., "$1,234.56")
 * @param element - Target HTMLElement to animate
 * @param finalText - Final text including prefix and value (e.g., "$1,234.56")
 * @param duration - Animation duration in seconds
 */
export const animateCurrencyCounter = (
  element: HTMLElement,
  finalText: string,
  duration: number = 1.2
): gsap.core.Tween => {
  const numericPart = parseFloat(finalText.replace(/[^0-9.]/g, "")) || 0;
  const prefix = finalText.match(/^[^0-9]*/)?.[0] || "";
  const obj = { value: 0 };
  
  return gsap.to(obj, {
    value: numericPart,
    duration,
    ease: "power2.out",
    delay: 0.2,
    onUpdate: () => {
      element.textContent = `${prefix}${obj.value.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    },
  });
};

// ============================================================================
// STAGGER ENTRANCE ANIMATIONS
// ============================================================================

/**
 * Standard stagger entrance animation for a list of elements
 * @param elements - Elements to animate (NodeList or Element[])
 * @param config - Animation config options
 */
export const staggerEntrance = (
  elements: Element[] | NodeListOf<Element>,
  config?: {
    y?: number;
    duration?: number;
    stagger?: number;
    delay?: number;
    ease?: string;
  }
): gsap.core.Tween => {
  const { y = 12, duration = 0.4, stagger = 0.05, delay = 0.1, ease = "power4.out" } = config || {};
  
  return gsap.fromTo(
    elements,
    { autoAlpha: 0, y },
    {
      autoAlpha: 1,
      y: 0,
      duration,
      ease,
      stagger,
      delay,
      force3D: true,
    }
  );
};

// ============================================================================
// FEEDBACK ANIMATIONS
// ============================================================================

/**
 * Success pulse animation (green glow)
 */
export const successPulse = (
  element: HTMLElement,
  color: string = "16, 185, 129" // emerald-500 RGB
): gsap.core.Timeline => {
  const tl = gsap.timeline();
  
  tl.to(element, {
    scale: 1,
    duration: 0.15,
    ease: "power2.out",
  })
    .to(element, {
      boxShadow: `0 0 0 2px rgba(${color}, 0.4), 0 0 12px rgba(${color}, 0.3)`,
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
};

/**
 * Error shake animation (red glow)
 */
export const errorShake = (
  element: HTMLElement,
  color: string = "239, 68, 68" // red-500 RGB
): gsap.core.Timeline => {
  const tl = gsap.timeline();

  tl.to(element, { x: -4, duration: 0.08, ease: "power2.out" })
    .to(element, { x: 4, duration: 0.08, ease: "power2.out" })
    .to(element, { x: -2, duration: 0.06 })
    .to(element, {
      x: 0,
      boxShadow: `0 0 0 2px rgba(${color}, 0.4)`,
      duration: 0.1,
    })
    .to(element, {
      boxShadow: "0 0 0 0 transparent",
      duration: 0.3,
      delay: 0.5,
    });

  return tl;
};

// ============================================================================
// ORCHIDPAL BRAND COLORS (for animation glow effects)
// ============================================================================

/** OrchidPal primary brand color RGB values */
export const ORCHID_MAIN_RGB = "159, 95, 128"; // #9f5f80

/** OrchidPal deep accent color RGB values */
export const ORCHID_DEEP_RGB = "88, 44, 77"; // #582c4d

/** Emerald success color RGB values */
export const EMERALD_RGB = "16, 185, 129"; // #10b981

/** Rose error color RGB values */
export const ROSE_RGB = "244, 63, 94"; // #f43f5e
