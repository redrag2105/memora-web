"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { scrollToElement, scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";

type NavigationOptions = { replace?: boolean; scroll?: boolean };
const PendingNavigationContext = createContext<string | null>(null);
const NavigateContext = createContext<((href: string, options?: NavigationOptions) => void) | null>(null);
type LeaveBlocker = (href: string, proceed: () => void) => boolean;
const RegisterNavigationBlocker = createContext<((blocker: LeaveBlocker) => () => void) | null>(null);

export function useStorefrontNavigationBlocker() {
  return useContext(RegisterNavigationBlocker);
}

export function useStorefrontNavigation() {
  return useContext(NavigateContext);
}

export function usePendingStorefrontRoute() {
  return useContext(PendingNavigationContext);
}

function anchorTarget(hash: string) {
  try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
}

function scrollToAnchor(target: HTMLElement) {
  if (prefersReducedMotion()) target.scrollIntoView({ behavior: "instant" });
  else scrollToElement(`#${CSS.escape(target.id)}`, parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
}

export function followLocalAnchor(url: URL, replace = false) {
  if (!url.hash || url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return false;
  const target = anchorTarget(url.hash);
  if (!target) return false;
  if (location.hash !== url.hash) {
    if (replace) history.replaceState(history.state, "", url.hash);
    else history.pushState(history.state, "", url.hash);
  }
  if (target.hasAttribute("tabindex")) target.focus({ preventScroll: true });
  scrollToAnchor(target);
  return true;
}

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [destination, setDestination] = useState<{ from: string; to: string; search: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const previousPath = useRef(pathname);
  const historyPath = useRef<string>(undefined);
  const keepScroll = useRef<string>(undefined);
  const destinationAnchor = useRef<{ path: string; hash: string }>(undefined);
  const blocker = useRef<LeaveBlocker | null>(null);
  const register = useCallback((guard: LeaveBlocker) => {
    blocker.current = guard;
    return () => { if (blocker.current === guard) blocker.current = null; };
  }, []);
  const pending = isPending && destination?.from === pathname ? destination : null;

  // The layout effect runs after the destination or its skeleton replaces Home in the DOM.
  useLayoutEffect(() => {
    const previous = previousPath.current;
    previousPath.current = pathname;
    if (previous !== pathname) {
      if (historyPath.current !== pathname && keepScroll.current !== pathname && !window.location.hash) scrollToPageTop();
      historyPath.current = undefined;
      keepScroll.current = undefined;
    }
  }, [pathname]);

  useEffect(() => {
    const queued = destinationAnchor.current;
    if (!queued || queued.path !== pathname) return;
    function revealAnchor() {
      const target = queued && anchorTarget(queued.hash);
      if (!target || location.hash !== queued.hash) return;
      destinationAnchor.current = undefined;
      observer.disconnect();
      scrollToAnchor(target);
    }
    const observer = new MutationObserver(revealAnchor);
    observer.observe(document.body, { childList: true, subtree: true });
    const frame = requestAnimationFrame(revealAnchor);
    const timeout = window.setTimeout(() => observer.disconnect(), 6_000);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.clearTimeout(timeout); };
  }, [pathname]);

  useEffect(() => {
    const restoreHistory = () => {
      historyPath.current = window.location.pathname === previousPath.current ? undefined : window.location.pathname;
      setDestination(null);
      destinationAnchor.current = undefined;
    };
    const clickAnchor = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (followLocalAnchor(new URL(link.href), link.hasAttribute("data-anchor-replace"))) event.preventDefault();
    };
    document.addEventListener("click", clickAnchor);
    window.addEventListener("popstate", restoreHistory);
    return () => {
      window.removeEventListener("popstate", restoreHistory);
      document.removeEventListener("click", clickAnchor);
    };
  }, []);

  const navigate = useCallback((href: string, { replace, scroll }: NavigationOptions = {}) => {
    const openDestination = () => {
      const { pathname: to, search, hash } = new URL(href, window.location.href);
      destinationAnchor.current = hash && scroll !== false ? { path: to, hash } : undefined;
      keepScroll.current = scroll === false ? to : undefined;
      setDestination(to === pathname ? null : { from: pathname, to, search });
      startTransition(() => {
        if (replace) router.replace(href, { scroll: hash ? false : scroll });
        else router.push(href, { scroll: hash ? false : scroll });
      });
    };
    if (!blocker.current?.(href, openDestination)) openDestination();
  }, [pathname, router]);

  return (
    <NavigateContext.Provider value={navigate}>
      <RegisterNavigationBlocker.Provider value={register}>
        <PendingNavigationContext.Provider value={pending ? pending.to + pending.search : null}>{children}</PendingNavigationContext.Provider>
      </RegisterNavigationBlocker.Provider>
    </NavigateContext.Provider>
  );
}
