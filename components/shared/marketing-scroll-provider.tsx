"use client";

import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { ScrollTrigger } from "@/lib/gsap-setup";
import { LenisContext } from "@/components/landing/lenis-context";
import { createSmoothScroll } from "@/lib/smooth-scroll";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { homeScrollProfile, homeScrollTiming, reducedMotionQuery, scrollProfiles, storefrontMotion } from "@/lib/motion";

function subscribeMotion(notify: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

/** One scroll owner for the Customer Web. Wheel smoothing is opted in by route. */
export function MarketingScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false);
  const policy = storefrontMotion(pathname);
  const useLenis = !reduced && (policy === "showcase" || policy === "discovery");
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useLayoutEffect(() => {
    const profile = policy === "showcase" ? homeScrollProfile() : scrollProfiles.responsive;
    const child = useLenis ? createSmoothScroll({
      lerp: profile.lerp,
      wheelMultiplier: profile.wheelMultiplier,
      ...(policy === "showcase" ? homeScrollTiming() : undefined),
    }) : undefined;
    lenisRef.current = child?.lenis ?? null;
    const boot = window as Window & { __memoraHomeReload?: ScrollRestoration };
    if (window.location.pathname === "/" && !window.location.hash && boot.__memoraHomeReload !== undefined) {
      const restoration = boot.__memoraHomeReload;
      delete boot.__memoraHomeReload;
      scrollToPageTop();
      ScrollTrigger.clearScrollMemory(restoration);
      ScrollTrigger.refresh();
      ScrollTrigger.update();
    }
    document.documentElement.dataset.scrollPolicy = policy;
    const ready = window.requestAnimationFrame(() => setLenis(child?.lenis ?? null));

    return () => {
      window.cancelAnimationFrame(ready);
      child?.destroy();
      lenisRef.current = null;
      delete document.documentElement.dataset.scrollPolicy;
    };
  }, [policy, useLenis]);

  // Next owns scroll placement and history restoration. Lenis only resyncs its measurements.
  useLayoutEffect(() => {
    const refreshId = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(refreshId);
  }, [pathname, useLenis]);

  return (
    <LenisContext.Provider value={useLenis ? lenis : null}>{children}</LenisContext.Provider>
  );
}
