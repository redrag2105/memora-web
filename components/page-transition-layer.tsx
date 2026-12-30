"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { restorePageScroll, scrollToElement, scrollToPageTop, stopPageScrollMotion } from "@/components/landing/lenis-scroll-bridge";
import { requestScrollRefresh, ScrollTrigger } from "@/lib/gsap-setup";
import { isProductDetailPath, storefrontScreenKey } from "@/lib/ui/storefront-navigation";

type NavigationOptions = { replace?: boolean; scroll?: boolean; focusContent?: boolean; feedbackTimeout?: number;
  presentation?: { kind: "ivory-gateway"; finalFrame?: string } };
type StorefrontPresentation = NonNullable<NavigationOptions["presentation"]> & { id: number; from: string; to: string };
type ChapterAnchorHistory = { href: string; top: number; focusId?: string };
type CollectionBrowsingHistory = ChapterAnchorHistory & { focusHref?: string };
const collectionScene = "[data-collection-cabinet], [data-collection-salon]";
const entrySnapshot = "memoraScrollEntry";
type ScrollEntry = { id: string; href: string };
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
  const search = useSearchParams().toString();
  const screen = storefrontScreenKey(pathname, search);
  const [destination, setDestination] = useState<{ from: string; to: string; search: string; feedbackTimeout?: number;
    feedbackExpired?: boolean; presentation?: StorefrontPresentation } | null>(null);
  const presentationId = useRef(0);
  const [isPending, startTransition] = useTransition();
  const [restoredPath, setRestoredPath] = useState<string>();
  const previousScreen = useRef(screen);
  const historyScreen = useRef<string>(undefined);
  const keepScroll = useRef<string>(undefined);
  const focusOnDeparture = useRef<string>(undefined);
  const skipAnchor = useRef<string>(undefined);
  const placedAnchor = useRef<string>(undefined);
  const collectionRestore = useRef<CollectionBrowsingHistory>(undefined);
  const entry = useRef<ScrollEntry>(undefined);
  const positions = useRef(new Map<string, ChapterAnchorHistory>());
  const blocker = useRef<LeaveBlocker | null>(null);
  const register = useCallback((guard: LeaveBlocker) => {
    blocker.current = guard;
    return () => { if (blocker.current === guard) blocker.current = null; };
  }, []);
  const pending = isPending && destination?.from === pathname && !destination.feedbackExpired ? destination : null;
  useEffect(() => {
    if (!pending?.feedbackTimeout) return;
    const timer = window.setTimeout(() => setDestination((current) => {
      // Route feedback can expire before arrival. Keep the presentation for the eventual destination.
      return current === pending ? { ...current, feedbackExpired: true } : current;
    }), pending.feedbackTimeout);
    return () => clearTimeout(timer);
  }, [pending]);

  // The layout effect runs after the destination or its skeleton replaces Home in the DOM.
  useLayoutEffect(() => {
    const previous = previousScreen.current;
    previousScreen.current = screen;
    const url = new URL(window.location.href);
    const keep = keepScroll.current === url.pathname + url.search + url.hash;
    if (previous !== screen) {
      stopPageScrollMotion();
      if (historyScreen.current !== screen && !keep && !url.hash) {
        scrollToPageTop();
        // A refresh may still hold the departing chapter's scroll position.
        ScrollTrigger.clearScrollMemory(window.history.scrollRestoration);
        ScrollTrigger.update();
      }
      historyScreen.current = undefined;
      requestScrollRefresh();
    }
    skipAnchor.current = keep ? url.href : undefined;
    keepScroll.current = undefined;
    const existing = history.state?.[entrySnapshot] as ScrollEntry | undefined;
    const next = existing?.href === url.href ? existing : { id: crypto.randomUUID(), href: url.href };
    entry.current = next;
    if (next !== existing) history.replaceState({ ...history.state, [entrySnapshot]: next }, "");
    if (!positions.current.has(next.id)) positions.current.set(next.id, { href: next.href, top: window.scrollY });
    if (positions.current.size > 80) {
      const oldest = positions.current.keys().next().value;
      if (oldest) positions.current.delete(oldest);
    }
  }, [pathname, screen, search]);

  useEffect(() => {
    const record = () => {
      const current = entry.current;
      if (current?.href === location.href && !collectionRestore.current) {
        positions.current.set(current.id, { href: current.href, top: window.scrollY });
      }
    };
    window.addEventListener("scroll", record, { passive: true });
    return () => window.removeEventListener("scroll", record);
  }, []);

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
      const content = document.querySelector("[data-route-content]");
      const loading = content?.querySelector("[data-route-loading], [data-catalog-loading], [data-loading-region]");
      if (loading && !allowClamp) {
        return;
      }
      if (!allowClamp && available < snapshot.top - 1) return;
      collectionRestore.current = undefined;
      restorePageScroll(Math.min(snapshot.top, Math.max(0, available)));
      const focus = snapshot.focusId && document.getElementById(snapshot.focusId) ||
        snapshot.focusHref && Array.from(document.querySelector(collectionScene)?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])
          .find((link) => link.href === snapshot.focusHref);
      if (focus instanceof HTMLElement) focus.focus({ preventScroll: true });
      requestScrollRefresh();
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
  }, [pathname, restoredPath, screen]);

  useEffect(() => {
    if (!focusOnDeparture.current || focusOnDeparture.current === screen) return;
    focusOnDeparture.current = undefined;
    const frame = requestAnimationFrame(() => document.getElementById("storefront-content")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [screen]);

  useLayoutEffect(() => {
    const { href, hash } = location;
    const anchor = pathname + hash;
    if (!hash) { placedAnchor.current = undefined; return; }
    if (skipAnchor.current === href || collectionRestore.current?.href === href) {
      placedAnchor.current = anchor;
      return;
    }
    if (placedAnchor.current === anchor) return;
    const content = document.getElementById("storefront-content");
    if (!content) return;
    function revealAnchor() {
      if (location.href !== href) { observer.disconnect(); return; }
      const target = anchorTarget(hash);
      if (!target) return;
      placedAnchor.current = anchor;
      observer.disconnect();
      const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      restorePageScroll(target.getBoundingClientRect().top + window.scrollY - offset);
      requestScrollRefresh();
    }
    const observer = new MutationObserver(revealAnchor);
    observer.observe(content, { childList: true, subtree: true });
    const frame = requestAnimationFrame(revealAnchor);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [pathname, search]);

  useEffect(() => {
    let frame = 0;
    const restoreHistory = (event: PopStateEvent) => {
      const entry = storefrontScreenKey(location.pathname, location.search);
      const samePage = entry === previousScreen.current;
      historyScreen.current = samePage ? undefined : entry;
      if (!samePage) setRestoredPath(location.pathname);
      setDestination(null);
      focusOnDeparture.current = undefined;
      keepScroll.current = undefined;
      stopPageScrollMotion();
      cancelAnimationFrame(frame);
      const href = location.href;
      const state = event.state as { anthologyAnchor?: ChapterAnchorHistory; collectionBrowsing?: CollectionBrowsingHistory; memoraScrollEntry?: ScrollEntry } | null;
      const browsing = state?.collectionBrowsing;
      const known = state?.memoraScrollEntry?.href === href && positions.current.get(state.memoraScrollEntry.id);
      // My Designs restores its account-scoped position after the device library is ready.
      collectionRestore.current = location.pathname === "/cart" && new URLSearchParams(location.search).get("tab") === "designs" ? undefined
        : browsing?.href === href && Number.isFinite(browsing.top) ? browsing
        : !samePage && known && known.href === href ? known : undefined;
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
      const url = new URL(link.href);
      if (followLocalAnchor(url, link.hasAttribute("data-anchor-replace"))) {
        placedAnchor.current = url.pathname + url.hash;
        event.preventDefault();
      }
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
      const url = new URL(href, window.location.href);
      const { pathname: to, search, hash } = url;
      if (scroll !== false && followLocalAnchor(url, replace)) { placedAnchor.current = to + hash; return; }
      stopPageScrollMotion();
      const leaving = entry.current;
      if (leaving?.href === location.href) positions.current.set(leaving.id, { href: leaving.href, top: window.scrollY });
      if (to !== pathname) {
        setRestoredPath(undefined);
        collectionRestore.current = undefined;
        if (!replace && document.querySelector(collectionScene)) {
          const active = document.activeElement;
          const snapshot: CollectionBrowsingHistory = { href: location.href, top: window.scrollY,
            focusId: active?.id || undefined, focusHref: active instanceof HTMLAnchorElement ? active.href : undefined };
          history.replaceState({ ...history.state, collectionBrowsing: snapshot }, "");
        }
      }
      keepScroll.current = scroll === false ? to + search + hash : undefined;
      focusOnDeparture.current = focusContent && storefrontScreenKey(to, search) !== screen ? screen : undefined;
      setDestination(to === pathname ? null : { from: pathname, to, search, feedbackTimeout,
        presentation: presentation && { ...presentation, from: pathname, to, id: ++presentationId.current } });
      startTransition(() => {
        if (replace) router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
      });
    };
    if (!blocker.current?.(href, openDestination)) openDestination();
  }, [pathname, router, screen]);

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
