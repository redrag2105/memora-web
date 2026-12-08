"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";

export const useMagneticEffect = (
  buttonRef: React.RefObject<HTMLElement | null>,
  strength: number = 0.28,
) => {
  useGSAP(
    () => {
      const button = buttonRef.current;
      if (!button) return;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (reducedMotion) return;

      const xTo = gsap.quickTo(button, "x", {
        duration: 0.35,
        ease: "power3.out",
      });
      const yTo = gsap.quickTo(button, "y", {
        duration: 0.35,
        ease: "power3.out",
      });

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
      };
    },
    { scope: buttonRef, dependencies: [strength] },
  );
};
