"use client";

import React, { useEffect, useState } from "react";
import type Lenis from "lenis";
import { LenisContext } from "@/components/landing/lenis-context";
import { createSmoothScroll } from "@/lib/smooth-scroll";

/** Smooth Lenis scroll for marketing pages (shop, about, etc.) */
export function MarketingScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    const smoothScroll = createSmoothScroll();
    const lenisStateId = window.setTimeout(
      () => setLenis(smoothScroll.lenis),
      0,
    );

    return () => {
      window.clearTimeout(lenisStateId);
      smoothScroll.destroy();
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
