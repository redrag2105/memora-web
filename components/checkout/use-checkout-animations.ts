"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export function useAutoHeight() {
  return {
    syncHeight: () => {},
  };
}

export function useStepTransition() {
  return {
    animateStepChange(
      fromEl: HTMLElement | null,
      toEl: HTMLElement | null,
      direction: "forward" | "backward",
      onComplete: () => void,
    ) {
      if (!fromEl || !toEl) {
        onComplete();
        return;
      }

      const offset = direction === "forward" ? 24 : -24;

      gsap.to(fromEl, {
        opacity: 0,
        x: -offset,
        duration: 0.18,
        ease: "power2.in",
        onComplete: () => {
          onComplete();
          gsap.fromTo(
            toEl,
            { opacity: 0, x: offset },
            { opacity: 1, x: 0, duration: 0.28, ease: "power3.out" },
          );
        },
      });
    },
  };
}

export function useSubmitButton() {
  const buttonRef = useRef<HTMLButtonElement>(null);

  const startLoading = () => {
    if (!buttonRef.current) return;
    const text = buttonRef.current.querySelector(".btn-text");
    const spinner = buttonRef.current.querySelector(".btn-spinner");
    gsap.to(text, { opacity: 0, duration: 0.15 });
    gsap.to(spinner, { opacity: 1, scale: 1, duration: 0.2 });
  };

  const showSuccess = (onComplete?: () => void) => {
    if (!buttonRef.current) {
      onComplete?.();
      return;
    }
    const spinner = buttonRef.current.querySelector(".btn-spinner");
    const check = buttonRef.current.querySelector(".btn-check");

    gsap.to(spinner, { opacity: 0, scale: 0.6, duration: 0.15 });
    gsap.to(check, {
      opacity: 1,
      scale: 1,
      duration: 0.25,
      ease: "back.out(2)",
      onComplete: () => onComplete?.(),
    });
  };

  const showError = () => {
    if (!buttonRef.current) return;
    const text = buttonRef.current.querySelector(".btn-text");
    const spinner = buttonRef.current.querySelector(".btn-spinner");

    gsap.to(spinner, { opacity: 0, scale: 0.6, duration: 0.15 });
    gsap.to(text, { opacity: 1, duration: 0.15 });
    gsap.fromTo(
      buttonRef.current,
      { x: -6 },
      { x: 0, duration: 0.35, ease: "elastic.out(1, 0.5)" },
    );
  };

  return { buttonRef, startLoading, showSuccess, showError };
}

function animateBorder(
  element: HTMLElement,
  borderColor: string,
  boxShadow: string,
) {
  gsap.to(element, {
    borderColor,
    boxShadow,
    duration: 0.18,
    ease: "power2.out",
  });
}

export function useInputValidation() {
  return {
    shakeInput(element: HTMLElement) {
      gsap.fromTo(
        element,
        { x: -6 },
        { x: 0, duration: 0.35, ease: "elastic.out(1, 0.45)" },
      );
    },
    showError(element: HTMLElement) {
      gsap.to(element, { height: "auto", opacity: 1, duration: 0.18 });
    },
    hideError(element: HTMLElement) {
      gsap.to(element, { height: 0, opacity: 0, duration: 0.18 });
    },
    successBorder(element: HTMLElement) {
      animateBorder(element, "#22c55e", "0 0 0 3px rgba(34,197,94,0.12)");
    },
    errorBorder(element: HTMLElement) {
      animateBorder(element, "#ef4444", "0 0 0 3px rgba(239,68,68,0.12)");
    },
    resetBorder(element: HTMLElement) {
      animateBorder(element, "rgba(26,54,66,0.1)", "0 0 0 0 rgba(0,0,0,0)");
    },
  };
}

export function useStickyOrderSummary(
  containerRef: RefObject<HTMLElement | null>,
  summaryRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!containerRef.current || !summaryRef.current || typeof window === "undefined") {
      return;
    }

    const trigger = ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top+=96",
      end: "bottom bottom",
      invalidateOnRefresh: true,
    });

    return () => trigger.kill();
  }, [containerRef, summaryRef]);
}
