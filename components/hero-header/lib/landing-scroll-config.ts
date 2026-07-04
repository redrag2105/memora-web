"use client";

import { ScrollTrigger } from "gsap/ScrollTrigger";

let configured = false;

/** Gọi một lần — giảm overhead ScrollTrigger trên landing */
export function configureLandingScroll() {
  if (configured || typeof window === "undefined") return;
  configured = true;

  ScrollTrigger.config({
    limitCallbacks: true,
    ignoreMobileResize: true,
  });
}
