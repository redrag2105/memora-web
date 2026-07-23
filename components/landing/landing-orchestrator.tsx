"use client";

import React, { useRef, useLayoutEffect, useEffect, useState } from "react";
import type Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCipherAnimations } from "./use-cipher-animations";
import { useBioringPromoAnimations } from "./use-bioring-promo-animations";
import { LenisContext } from "./lenis-context";

import { AvantHero } from "./sections/avant-hero";
import { createSmoothScroll } from "@/lib/smooth-scroll";

import { SectionMorph } from "./sections/section-morph";
import { SectionProcess } from "./sections/section-process";
import { SectionMemory } from "./sections/section-memory";
import { SectionBioringMelt } from "./sections/section-bioring-melt";
import { SiteFooter } from "@/components/ui/site-footer";

export default function LandingOrchestrator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      // Clear any overflow lock left by collection / page-transition races.
      document.body.style.removeProperty("overflow");
      document.documentElement.style.removeProperty("overflow");
    }
  }, []);

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.body.style.removeProperty("overflow");
    document.documentElement.style.removeProperty("overflow");
    ScrollTrigger.clearScrollMemory("manual");

    const smoothScroll = createSmoothScroll();
    smoothScroll.lenis.scrollTo(0, { immediate: true, force: true });
    const lenisStateId = window.setTimeout(
      () => setLenis(smoothScroll.lenis),
      0,
    );
    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 600);

    return () => {
      window.clearTimeout(lenisStateId);
      window.clearTimeout(refreshId);
      smoothScroll.destroy();
      setLenis(null);
    };
  }, []);

  useCipherAnimations(containerRef);
  useBioringPromoAnimations(containerRef);

  return (
    <LenisContext.Provider value={lenis}>
      <div
        id="top"
        ref={containerRef}
        className="relative isolate w-full overflow-x-clip"
      >
        <AvantHero />
        <SectionMorph />
        <div
          className="pointer-events-none relative z-40 h-0 w-full overflow-visible"
          aria-hidden
        >
          <svg
            className="absolute inset-x-0 top-[clamp(-5.5rem,-6vw,-3.5rem)] h-[clamp(10rem,15vw,14rem)] w-full"
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
            focusable="false"
          >
            <defs>
              <linearGradient
                id="morphProcessWaveFill"
                x1="0%"
                x2="100%"
                y1="18%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#061014" />
                <stop offset="48%" stopColor="#10202a" />
                <stop offset="100%" stopColor="#050606" />
              </linearGradient>
              <linearGradient
                id="morphProcessWaveLine"
                x1="0%"
                x2="100%"
                y1="0%"
                y2="0%"
              >
                <stop offset="0%" stopColor="rgba(220,201,160,0)" />
                <stop offset="48%" stopColor="rgba(220,201,160,0.5)" />
                <stop offset="100%" stopColor="rgba(220,201,160,0)" />
              </linearGradient>
            </defs>
            <path
              d="M0 0 H1440 V106 C1216 158 1056 187 880 140 C704 93 604 118 436 153 C277 186 174 122 0 162 Z"
              fill="url(#morphProcessWaveFill)"
            />
            <path
              d="M0 162 C174 122 277 186 436 153 C604 118 704 93 880 140 C1056 187 1216 158 1440 106"
              fill="none"
              stroke="url(#morphProcessWaveLine)"
              strokeLinecap="round"
              strokeWidth="1"
            />
            <path
              d="M0 198 C204 162 338 212 516 180 C704 147 812 128 982 167 C1152 208 1282 189 1440 152"
              fill="none"
              stroke="rgba(250,248,245,0.075)"
              strokeLinecap="round"
              strokeWidth="0.8"
            />
          </svg>
        </div>
        <SectionProcess />
        <div
          className="pointer-events-none relative z-50 h-0 w-full overflow-visible"
          aria-hidden
        >
          <div className="absolute inset-x-0 top-[-24svh] h-[48svh] bg-[linear-gradient(to_bottom,rgba(5,6,6,0)_0%,rgba(5,6,6,0.22)_24%,rgba(5,6,6,0.46)_48%,rgba(5,6,6,0.24)_74%,rgba(5,6,6,0)_100%)] blur-sm" />
        </div>
        <SectionMemory />
        <SectionBioringMelt />

        <div
          className="relative z-20 h-[10svh] min-h-24 bg-[#eee7dc]"
          aria-hidden="true"
        />
        <SiteFooter className="relative border-t-0" />
      </div>
    </LenisContext.Provider>
  );
}
