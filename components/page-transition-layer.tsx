"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { restorePageScroll, scrollToElement, scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { ScrollTrigger } from "@/lib/gsap-setup";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";

type NavigationOptions = { replace?: boolean; scroll?: boolean; focusContent?: boolean; feedbackTimeout?: number;
  presentation?: { kind: "ivory-gateway"; finalFrame?: string } };
type StorefrontPresentation = NonNullable<NavigationOptions["presentation"]> & { id: number; from: string; to: string };
type ChapterAnchorHistory = { href: string; top: number; focusId?: string };
type CollectionBrowsingHistory = Pick<ChapterAnchorHistory, "href" | "top">;
const collectionScene = "[data-collection-cabinet], [data-collection-salon]";
const PendingNavigationContext = createContext<string | null>(null);
const StorefrontPresentationContext = createContext<StorefrontPresentation | undefined>(undefined);
const CollectionEntryContext = createContext<"document" | "intentional" | "restore" | "gateway">("document");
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

export function useStorefrontPresentation() {
  return useContext(StorefrontPresentationContext);
}

export function useCollectionEntry() {
  return useContext(CollectionEntryContext);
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
  const [destination, setDestination] = useState<{ from: string; to: string; search: string; feedbackTimeout?: number; presentation?: StorefrontPresentation } | null>(null);
  const presentationId = useRef(0);
  const [isPending, startTransition] = useTransition();
  const [restoredPath, setRestoredPath] = useState<string>();
  const previousPath = useRef(pathname);
  const historyPath = useRef<string>(undefined);
  const keepScroll = useRef<string>(undefined);
  const focusOnDeparture = useRef<string>(undefined);
  const destinationAnchor = useRef<{ path: string; hash: string }>(undefined);
  const collectionRestore = useRef<CollectionBrowsingHistory>(undefined);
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
      if (historyPath.current !== pathname && keepScroll.current !== pathname && !window.location.hash) {
        scrollToPageTop();
        // A refresh may still hold the departing chapter's scroll position.
        ScrollTrigger.clearScrollMemory();
        ScrollTrigger.update();
      }
      historyPath.current = undefined;
      keepScroll.current = undefined;
    }
  }, [pathname]);

  useEffect(() => {
    const snapshot = collectionRestore.current;
    if (restoredPath !== pathname || !snapshot || snapshot.href !== location.href) return;
    let frame = 0;
    const observer = new ResizeObserver(queue);
    const timeout = window.setTimeout(() => restore(true), 2500);
    function clear() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    }
    function restore(allowClamp = false) {
      if (!snapshot || collectionRestore.current !== snapshot || snapshot.href !== location.href) { clear(); return; }
      const available = document.documentElement.scrollHeight - window.innerHeight;
      if (!document.querySelector(collectionScene)) {
        if (allowClamp) clear();
        return;
      }
      if (!allowClamp && available < snapshot.top - 1) return;
      collectionRestore.current = undefined;
      restorePageScroll(Math.min(snapshot.top, Math.max(0, available)));
      clear();
    }
    function queue() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => restore());
    }
    const content = document.getElementById("storefront-content");
    if (content) observer.observe(content);
    queue();
    return clear;
  }, [pathname, restoredPath]);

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
      if (!samePage) setRestoredPath(location.pathname);
      setDestination(null);
      focusOnDeparture.current = undefined;
      destinationAnchor.current = undefined;
      cancelAnimationFrame(frame);
      const href = location.href;
      const state = event.state as { anthologyAnchor?: ChapterAnchorHistory; collectionBrowsing?: CollectionBrowsingHistory } | null;
      const browsing = state?.collectionBrowsing;
      collectionRestore.current = browsing?.href === href && Number.isFinite(browsing.top) ? browsing : undefined;
      if (!samePage) return;
      const snapshot = state?.anthologyAnchor;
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
      if (to !== pathname) {
        setRestoredPath(undefined);
        collectionRestore.current = undefined;
        if (!replace && document.querySelector(collectionScene)) {
          const snapshot: CollectionBrowsingHistory = { href: location.href, top: window.scrollY };
          history.replaceState({ ...history.state, collectionBrowsing: snapshot }, "");
        }
      }
      destinationAnchor.current = hash && scroll !== false ? { path: to, hash } : undefined;
      keepScroll.current = scroll === false ? to : undefined;
      focusOnDeparture.current = focusContent && to !== pathname ? pathname : undefined;
      setDestination(to === pathname ? null : { from: pathname, to, search, feedbackTimeout,
        presentation: presentation && { ...presentation, from: pathname, to, id: ++presentationId.current } });
      startTransition(() => {
        if (replace) router.replace(href, { scroll: hash ? false : scroll });
        else router.push(href, { scroll: hash ? false : scroll });
      });
    };
    if (!blocker.current?.(href, openDestination)) openDestination();
  }, [pathname, router]);

  const arriving = destination?.to === pathname ? destination : null;
  const collectionEntry = restoredPath === pathname ? "restore"
    : arriving?.presentation?.kind === "ivory-gateway" ? "gateway"
    : arriving ? "intentional" : "document";
  return (
    <NavigateContext.Provider value={navigate}>
      <RegisterNavigationBlocker.Provider value={register}>
        <PendingNavigationContext.Provider value={pending ? pending.to + pending.search : null}>
          <StorefrontPresentationContext.Provider value={destination?.presentation}>
            <CollectionEntryContext.Provider value={collectionEntry}>{children}</CollectionEntryContext.Provider>
          </StorefrontPresentationContext.Provider>
        </PendingNavigationContext.Provider>
      </RegisterNavigationBlocker.Provider>
    </NavigateContext.Provider>
  );
}
