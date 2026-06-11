"use client";

import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap-setup";

/**
 * A reusable hook for a subtle, elegant table row hover animation.
 * Animates scale and a gentle box-shadow.
 *
 * @returns A `handleRowHover` function to be used with onMouseEnter/onMouseLeave events.
 */
export function useRowHoverAnimation() {
  const { contextSafe } = useGSAP();

  const handleRowHover = contextSafe((el: HTMLElement, enter: boolean) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, {
      scale: enter ? 1.005 : 1,
      boxShadow: enter
        ? "0 4px 20px -4px rgba(20,40,29,0.08)"
        : "0 0px 0px 0px rgba(20,40,29,0)",
      duration: 0.2,
      ease: "power3.out",
    });
  });

  return { handleRowHover };
}
