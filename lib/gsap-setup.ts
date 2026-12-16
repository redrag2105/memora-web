"use client";

/**
 * Centralized GSAP Plugin Registration
 * ====================================
 * This file registers all GSAP plugins ONCE at app initialization.
 * Import this file in the root layout to ensure plugins are available globally.
 *
 * IMPORTANT: Do NOT call gsap.registerPlugin() anywhere else in the codebase.
 * All plugin registrations should happen here to prevent:
 * - Multiple registration calls
 * - Memory leaks
 * - Inconsistent plugin availability
 */

// Import all from gsap/all to get proper plugin exports
import {
  gsap,
  ScrollTrigger,
  TextPlugin,
  Observer,
  SplitText,
  ScrambleTextPlugin,
  MorphSVGPlugin,
  DrawSVGPlugin,
  CustomEase,
  CustomWiggle,
  Flip,
} from "gsap/all";
import { useGSAP } from "@gsap/react";

// ============================================================================
// PLUGIN REGISTRATION (runs once on module load)
// ============================================================================
if (typeof window !== "undefined") {
  // Register React integration
  gsap.registerPlugin(useGSAP);

  // Register core plugins
  gsap.registerPlugin(
    ScrollTrigger,
    TextPlugin,
    Observer,
    SplitText,
    ScrambleTextPlugin,
    MorphSVGPlugin,
    Flip,
    DrawSVGPlugin,
    CustomEase,
    CustomWiggle
  );

  // Register precision hardware eases for IoT-style animations
  CustomEase.create("machined", "M0,0 C0.14,0.001 0.424,0.025 0.536,0.086 0.69,0.168 0.818,0.542 0.88,0.712 0.933,0.86 0.968,0.994 1,1");
  CustomEase.create("chassis-slot", "M0,0 C0.36,0 0.66,0.08 0.74,0.3 0.84,0.58 0.88,0.82 1,1");
  CustomEase.create("ring-glide", "M0,0 C0.18,0.02 0.42,0.16 0.58,0.38 0.76,0.62 0.9,0.86 1,1");
  CustomEase.create("ring-scale", "M0,0 C0.32,0 0.52,0.22 0.7,0.55 0.78,0.68 0.9,0.86 1,1");
  
  // Register CustomWiggle for haptic micro-vibrations
  CustomWiggle.create("haptic", { wiggles: 6, type: "easeOut" });
  CustomWiggle.create("alert-pulse", { wiggles: 3, type: "uniform" });

  // Configure global defaults for consistent animations
  gsap.defaults({
    ease: "power3.out",
    duration: 0.5,
  });

  // Configure ScrollTrigger defaults
  ScrollTrigger.defaults({
    toggleActions: "play none none reverse",
  });
}

// ============================================================================
// SAFE ANIMATION CHARACTER SETS
// ============================================================================
// Use these instead of raw special characters to prevent rendering issues

/** Safe scramble characters for tech-themed effects */
export const SCRAMBLE_CHARS_TECH = "<>[]{}#@$%";

/** Safe scramble characters for numeric counters */
export const SCRAMBLE_CHARS_NUMERIC = "0123456789";

/** Safe scramble characters for currency displays */
export const SCRAMBLE_CHARS_CURRENCY = "0123456789$,.";

/** Sensor data scramble - clean numeric for IoT data processing */
export const SCRAMBLE_CHARS_SENSOR = "01234567";

// ============================================================================
// EXPORTS - Re-export for convenient imports
// ============================================================================
export {
  gsap,
  useGSAP,
  ScrollTrigger,
  TextPlugin,
  Observer,
  SplitText,
  ScrambleTextPlugin,
  MorphSVGPlugin,
  Flip,
  DrawSVGPlugin,
  CustomEase,
  CustomWiggle,
};

// ============================================================================
// UTILITY: Reduced Motion Check
// ============================================================================
export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let refreshFrame = 0;

export function requestScrollRefresh() {
  if (refreshFrame) return;
  refreshFrame = requestAnimationFrame(() => {
    refreshFrame = 0;
    ScrollTrigger.refresh();
  });
}

// ============================================================================
// UTILITY: ScrollTrigger Cleanup
// ============================================================================
export const cleanupScrollTriggers = () => {
  ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  ScrollTrigger.refresh();
};
