"use client";

import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Scroller đồng bộ với Lenis proxy trong landing-orchestrator */
export const LANDING_SCROLLER =
  typeof document !== "undefined"
    ? document.documentElement
    : (null as unknown as HTMLElement);

let configured = false;

export function configureLandingScroll() {
  if (configured || typeof window === "undefined") return;
  configured = true;

  ScrollTrigger.config({
    limitCallbacks: true,
    ignoreMobileResize: true,
    autoRefreshEvents: "visibilitychange,DOMContentLoaded,load",
  });

  // Lenis owns wheel/touch inertia. Avoid intercepting input twice.
}

type ScrollDefaults = ScrollTrigger.Vars;

/** Defaults cho mọi ScrollTrigger trên landing */
export function landingScrollTrigger(vars: ScrollDefaults): ScrollDefaults {
  return {
    scroller: LANDING_SCROLLER,
    invalidateOnRefresh: true,
    anticipatePin: 1,
    ...vars,
  };
}

export const LANDING_SCRUB = {
  tight: 0.5,
  smooth: 0.82,
  luxury: 1.08,
} as const;

/** Desktop có hover preview — giảm scrub parallax */
export const LANDING_CURSOR_DESKTOP =
  "(hover: hover) and (pointer: fine)" as const;
