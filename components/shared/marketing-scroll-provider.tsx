"use client";

import React, { useEffect, useState } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LenisContext } from "@/components/landing/lenis-context";
import { registerLenis } from "@/components/landing/lenis-scroll-bridge";
import { configureLandingScroll } from "@/components/landing/landing-scroll-config";

gsap.registerPlugin(ScrollTrigger);

/** Smooth Lenis scroll for marketing pages (shop, about, etc.) */
export function MarketingScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    configureLandingScroll();

    const root = document.documentElement;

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

    instance.start();
    setLenis(instance);
    registerLenis(instance);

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

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 120);

    return () => {
      window.clearTimeout(refreshId);
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      ScrollTrigger.scrollerProxy(root, {});
      gsap.ticker.remove(onTicker);
      instance.destroy();
      registerLenis(null);
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
