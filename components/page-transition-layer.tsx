"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { restorePageScroll, scrollToElement, scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";

type NavigationOptions = { replace?: boolean; scroll?: boolean; focusContent?: boolean; feedbackTimeout?: number; presentation?: "ivory-gateway" };
type ChapterAnchorHistory = { href: string; top: number; focusId?: string };
const PendingNavigationContext = createContext<string | null>(null);
const PendingPresentationContext = createContext<NavigationOptions["presentation"]>(undefined);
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

export function usePendingStorefrontPresentation() {
  return useContext(PendingPresentationContext);
}

function anchorTarget(hash: string) {
  try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
}

function scrollToAnchor(target: HTMLElement) {
  if (isProductDetailPath(location.pathname) || prefersReducedMotion()) target.scrollIntoView({ behavior: "instant" });
  else scrollToElement(`#${CSS.escape(target.id)}`, parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
}

export function followLocalAnchor(url: URL, replace = false) {
  if (!url.hash || url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return false;
  const target = anchorTarget(url.hash);
  if (!target) return false;
  if (location.hash !== url.hash) {
    if (replace) history.replaceState(history.state, "", url.hash);
    else if (target.hasAttribute("data-anthology-chapter")) {
      const state = { ...history.state };
      const focusId = document.activeElement?.id;
      const anthologyAnchor: ChapterAnchorHistory = {
        href: location.href, top: window.scrollY,
        focusId: focusId?.startsWith("cabinet-anchor-") ? focusId : undefined,
      };
      history.replaceState({ ...state, anthologyAnchor }, "");
      delete state.anthologyAnchor;
      history.pushState(state, "", url.hash);
    } else history.pushState(history.state, "", url.hash);
  }
  if (target.hasAttribute("tabindex")) target.focus({ preventScroll: true });
  scrollToAnchor(target);
  return true;
}

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [destination, setDestination] = useState<{ from: string; to: string; search: string; feedbackTimeout?: number; presentation?: NavigationOptions["presentation"] } | null>(null);
  const [isPending, startTransition] = useTransition();
  const previousPath = useRef(pathname);
  const historyPath = useRef<string>(undefined);
  const keepScroll = useRef<string>(undefined);
  const focusOnDeparture = useRef<string>(undefined);
  const destinationAnchor = useRef<{ path: string; hash: string }>(undefined);
  const blocker = useRef<LeaveBlocker | null>(null);
  const register = useCallback((guard: LeaveBlocker) => {
    blocker.current = guard;
    return () => { if (blocker.current === guard) blocker.current = null; };
  }, []);
  const pending = isPending && destination?.from === pathname ? destination : null;
  useEffect(() => {
    if (!pending?.feedbackTimeout) return;
    const timer = window.setTimeout(() => setDestination((current) => current === pending ? null : current), pending.feedbackTimeout);
    return () => clearTimeout(timer);
  }, [pending]);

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
    if (!focusOnDeparture.current || focusOnDeparture.current === pathname) return;
    focusOnDeparture.current = undefined;
    const frame = requestAnimationFrame(() => document.getElementById("storefront-content")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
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
    let frame = 0;
    const restoreHistory = (event: PopStateEvent) => {
      const samePage = location.pathname === previousPath.current;
      historyPath.current = samePage ? undefined : location.pathname;
      setDestination(null);
      focusOnDeparture.current = undefined;
      destinationAnchor.current = undefined;
      cancelAnimationFrame(frame);
      if (!samePage) return;
      const href = location.href;
      const snapshot = (event.state as { anthologyAnchor?: ChapterAnchorHistory } | null)?.anthologyAnchor;
      const target = anchorTarget(location.hash);
      if (snapshot?.href !== href && !target?.hasAttribute("data-anthology-chapter")) return;
      frame = requestAnimationFrame(() => {
        if (location.href !== href) return;
        if (snapshot?.href === href && Number.isFinite(snapshot.top)) {
          if (snapshot.focusId) document.getElementById(snapshot.focusId)?.focus({ preventScroll: true });
          restorePageScroll(snapshot.top);
        } else if (target?.hasAttribute("data-anthology-chapter")) {
          target.focus({ preventScroll: true });
          const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
          restorePageScroll(target.getBoundingClientRect().top + window.scrollY - offset);
        }
      });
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
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", restoreHistory);
      document.removeEventListener("click", clickAnchor);
    };
  }, []);

  const navigate = useCallback((href: string, { replace, scroll, focusContent, feedbackTimeout, presentation }: NavigationOptions = {}) => {
    const openDestination = () => {
      const { pathname: to, search, hash } = new URL(href, window.location.href);
      destinationAnchor.current = hash && scroll !== false ? { path: to, hash } : undefined;
      keepScroll.current = scroll === false ? to : undefined;
      focusOnDeparture.current = focusContent && to !== pathname ? pathname : undefined;
      setDestination(to === pathname ? null : { from: pathname, to, search, feedbackTimeout, presentation });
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
        <PendingNavigationContext.Provider value={pending ? pending.to + pending.search : null}>
          <PendingPresentationContext.Provider value={pending?.presentation}>{children}</PendingPresentationContext.Provider>
        </PendingNavigationContext.Provider>
      </RegisterNavigationBlocker.Provider>
    </NavigateContext.Provider>
  );
}
