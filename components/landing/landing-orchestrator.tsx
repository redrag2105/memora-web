"use client";

import React, { useRef, useLayoutEffect, useEffect, useState } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCipherAnimations } from "./use-cipher-animations";
import { useBioringPromoAnimations } from "./use-bioring-promo-animations";
import { LenisContext } from "./lenis-context";

import { registerLenis } from "./lenis-scroll-bridge";
import { configureLandingScroll } from "./landing-scroll-config";
import { OccupiedHero } from "@/components/hero-header";

import { SectionMorph } from "./sections/section-morph";
import { SectionProcess } from "./sections/section-process";
import { SectionMemory } from "./sections/section-memory";
import { SectionCta } from "./sections/section-cta";
import { SiteFooter } from "@/components/ui/site-footer";

gsap.registerPlugin(ScrollTrigger);

export default function LandingOrchestrator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    configureLandingScroll();

    const instance = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.78,
      touchMultiplier: 1.05,
      syncTouch: true,
      autoRaf: false,
    });

    instance.stop();
    setLenis(instance);
    registerLenis(instance);

    const root = document.documentElement;

    ScrollTrigger.scrollerProxy(root, {
      scrollTop(value) {
        if (typeof value === "number") {
          instance.scrollTo(value, { immediate: true });
        }
        return instance.scroll;
      },
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      },
      pinType: "fixed",
    });

    instance.on("scroll", ScrollTrigger.update);

    const onRefresh = () => instance.resize();
    ScrollTrigger.addEventListener("refresh", onRefresh);

    const onTicker = (time: number) => {
      instance.raf(time * 1000);
    };
    gsap.ticker.add(onTicker);
    gsap.ticker.lagSmoothing(0);

    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    const refreshId2 = window.setTimeout(() => ScrollTrigger.refresh(), 600);

    return () => {
      window.clearTimeout(refreshId);
      window.clearTimeout(refreshId2);
      window.removeEventListener("load", onLoad);
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      ScrollTrigger.scrollerProxy(root, {});
      gsap.ticker.remove(onTicker);
      instance.destroy();
      registerLenis(null);
      setLenis(null);
    };
  }, []);

  useCipherAnimations(containerRef);
  useBioringPromoAnimations(containerRef);

  return (
    <LenisContext.Provider value={lenis}>
      <div ref={containerRef} className="relative w-full overflow-x-clip">
        <OccupiedHero />
        <SectionMorph />
        <SectionProcess />
        <SectionMemory />
        <SectionCta />

        <SiteFooter />
      </div>
    </LenisContext.Provider>
  );
}
