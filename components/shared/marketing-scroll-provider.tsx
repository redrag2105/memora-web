"use client";

import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { requestScrollRefresh, ScrollTrigger } from "@/lib/gsap-setup";
import { LenisContext } from "@/components/landing/lenis-context";
import { createSmoothScroll } from "@/lib/smooth-scroll";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { homeScrollProfile, homeScrollTiming, reducedMotionQuery, scrollProfiles, showcaseWheelDelta, storefrontMotion } from "@/lib/motion";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";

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
  const useLenis = !reduced && !isProductDetailPath(pathname) && (policy === "showcase" || policy === "discovery");
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useLayoutEffect(() => {
    const showcase = policy === "showcase";
    const profile = showcase ? homeScrollProfile() : scrollProfiles.responsive;
    const child = useLenis ? createSmoothScroll({
      lerp: profile.lerp,
      wheelMultiplier: profile.wheelMultiplier,
      ...(showcase && {
        ...homeScrollTiming(),
        virtualScroll: (input) => {
          if (input.event.type === "wheel" && Math.abs(input.deltaY) >= Math.abs(input.deltaX)) {
            input.deltaY = showcaseWheelDelta(input.deltaY);
          }
          return true;
        },
      }),
    }) : undefined;
    lenisRef.current = child?.lenis ?? null;
    const boot = window as Window & { __memoraHomeReload?: ScrollRestoration };
    if (window.location.pathname === "/" && !window.location.hash && boot.__memoraHomeReload !== undefined) {
      const restoration = boot.__memoraHomeReload;
      delete boot.__memoraHomeReload;
      scrollToPageTop();
      ScrollTrigger.clearScrollMemory(restoration);
      ScrollTrigger.update();
      requestScrollRefresh();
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
    lenisRef.current?.resize();
    requestScrollRefresh();
  }, [pathname, useLenis]);

  useLayoutEffect(() => {
    const syncVisibleScroll = () => {
      if (document.hidden) return;
      ScrollTrigger.update();
      requestScrollRefresh();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) syncVisibleScroll();
    };
    document.addEventListener("visibilitychange", syncVisibleScroll);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibleScroll);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <LenisContext.Provider value={useLenis ? lenis : null}>{children}</LenisContext.Provider>
  );
}
