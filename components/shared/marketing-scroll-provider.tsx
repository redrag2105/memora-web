"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LenisContext } from "@/components/landing/lenis-context";
import { createSmoothScroll } from "@/lib/smooth-scroll";

function resetScrollPosition(lenis?: Lenis | null) {
  window.history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  lenis?.scrollTo(0, { immediate: true, force: true });
}

/** Smooth Lenis scroll for marketing pages (shop, about, etc.) */
export function MarketingScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const smoothScroll = createSmoothScroll();
    lenisRef.current = smoothScroll.lenis;
    resetScrollPosition(smoothScroll.lenis);
    const lenisStateId = window.setTimeout(() => {
      setLenis(smoothScroll.lenis);
    }, 0);

    return () => {
      window.clearTimeout(lenisStateId);
      smoothScroll.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, []);

  // Client navigations keep this provider mounted — reset Lenis/window scroll.
  useLayoutEffect(() => {
    resetScrollPosition(lenisRef.current ?? lenis);
    ScrollTrigger.clearScrollMemory("manual");
    const refreshId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(refreshId);
  }, [pathname, lenis]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
