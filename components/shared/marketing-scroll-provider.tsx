"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LenisContext } from "@/components/landing/lenis-context";
import { createSmoothScroll } from "@/lib/smooth-scroll";

/** Smooth Lenis scroll for marketing pages (shop, about, etc.) */
export function MarketingScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // The cart has no scroll-linked scenes; let the browser scroll it directly.
  const useNativeScroll = pathname === "/cart" || pathname === "/checkout";
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (useNativeScroll) return;

    const smoothScroll = createSmoothScroll();
    lenisRef.current = smoothScroll.lenis;
    const lenisStateId = window.setTimeout(() => {
      setLenis(smoothScroll.lenis);
    }, 0);

    return () => {
      window.clearTimeout(lenisStateId);
      smoothScroll.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, [useNativeScroll]);

  // Next owns scroll placement and history restoration. Lenis only resyncs its measurements.
  useLayoutEffect(() => {
    if (useNativeScroll) return;
    const refreshId = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(refreshId);
  }, [pathname, useNativeScroll]);

  return (
    <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>
  );
}
