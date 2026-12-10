"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const fallbackSelector = "[data-route-loading], [data-catalog-loading]";
const easing = "cubic-bezier(0.2, 0.65, 0.3, 1)";

export function RouteReveal({ pathname, children, className, account = false }: {
  pathname: string;
  children: ReactNode;
  className?: string;
  account?: boolean;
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
    const animate = (opacity: number, entering = false) => {
      reveal?.cancel();
      if (!reducedMotion.matches && typeof element.animate === "function") {
        const duration = account ? (entering ? 280 : 200) : 180;
        const motion = account && entering ? [
          { opacity, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" },
        ] : [{ opacity }, { opacity: 1 }];
        reveal = element.animate(motion, { duration, easing });
      }
    };
    const hasFallback = () => Boolean(element.querySelector(fallbackSelector));
    let loading = hasFallback();
    if (routeChanged) animate(loading ? 0.88 : 0.78, true);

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
  }, [account, pathname]);

  return <div ref={target} data-route-content className={className}>{children}</div>;
}
