"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const fallbackSelector = "[data-route-loading], [data-catalog-loading]";
const easing = "cubic-bezier(0.2, 0.65, 0.3, 1)";

export function RouteReveal({ pathname, children, className }: {
  pathname: string;
  children: ReactNode;
  className?: string;
}) {
  const target = useRef<HTMLDivElement>(null);
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    const element = target.current;
    if (!element) return;
    const routeChanged = previousPath.current !== pathname;
    previousPath.current = pathname;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reveal: Animation | undefined;
    const animate = (opacity: number) => {
      reveal?.cancel();
      if (!reducedMotion.matches && typeof element.animate === "function") {
        reveal = element.animate([{ opacity }, { opacity: 1 }], { duration: 180, easing });
      }
    };
    const hasFallback = () => Boolean(element.querySelector(fallbackSelector));
    let loading = hasFallback();
    if (routeChanged) animate(loading ? 0.88 : 0.78);

    const observer = new MutationObserver(() => {
      const nextLoading = hasFallback();
      if (nextLoading === loading) return;
      loading = nextLoading;
      animate(loading ? 0.88 : 0.83);
    });
    observer.observe(element, { childList: true, subtree: true });
    const stopForReducedMotion = () => { if (reducedMotion.matches) reveal?.cancel(); };
    reducedMotion.addEventListener("change", stopForReducedMotion);
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", stopForReducedMotion);
      reveal?.cancel();
    };
  }, [pathname]);

  return <div ref={target} data-route-content className={className}>{children}</div>;
}
