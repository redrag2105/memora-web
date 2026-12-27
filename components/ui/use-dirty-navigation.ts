"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useStorefrontNavigation, useStorefrontNavigationBlocker } from "@/components/page-transition-layer";

type HistoryNavigation = EventTarget & {
  traverseTo(key: string): { finished: Promise<unknown> };
  currentEntry?: { index: number };
  entries(): { index: number; url?: string }[];
};
type HistoryTraverse = Event & { navigationType: string; destination: { sameDocument: boolean; key: string; url: string } };
export const browserNavigation = () => (window as Window & { navigation?: HistoryNavigation }).navigation;

export type LeaveIntent = { href: string; proceed: () => void | Promise<unknown> };

function sameOriginDestination(href: string) {
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    return url.pathname + url.search + url.hash;
  } catch { return undefined; }
}

export function useDirtyNavigation({ dirty, unload, onLeave, storefront = false }: {
  dirty: boolean; unload: boolean; onLeave: (intent: LeaveIntent) => void; storefront?: boolean;
}) {
  const navigate = useStorefrontNavigation();
  const register = useStorefrontNavigationBlocker();
  const bypass = useRef(false);
  const permittedKey = useRef<string>(undefined);
  const ask = useEffectEvent(onLeave);

  useEffect(() => {
    if (!unload) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (bypass.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unload]);

  useEffect(() => {
    if (!dirty) return;
    const unregister = storefront ? register?.((href, proceed) => {
      const target = sameOriginDestination(href);
      if (bypass.current || !target) return false;
      ask({ href: target, proceed });
      return true;
    }) : undefined;
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (!navigate || bypass.current || !(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self") ||
          link.hasAttribute("download") || link.hasAttribute("data-order-navigation")) return;
      const href = sameOriginDestination(link.href);
      if (!href) return;
      event.preventDefault();
      ask({ href, proceed: () => {
        bypass.current = true;
        try { navigate(href); } finally { bypass.current = false; }
      } });
    };
    const navigation = browserNavigation();
    const traverse = (event: Event) => {
      const { navigationType, destination } = event as HistoryTraverse;
      if (bypass.current || navigationType !== "traverse" || !destination.sameDocument || !event.cancelable ||
          destination.key === permittedKey.current) return;
      const href = sameOriginDestination(destination.url);
      if (!href) return;
      const from = location.href;
      event.preventDefault();
      ask({ href, proceed: async () => {
        if (location.href !== from || browserNavigation() !== navigation) return;
        permittedKey.current = destination.key;
        try { await navigation?.traverseTo(destination.key).finished; }
        catch { /* The original entry may no longer be available. */ }
        finally { permittedKey.current = undefined; }
      } });
    };
    document.addEventListener("click", click, true);
    navigation?.addEventListener("navigate", traverse);
    return () => {
      unregister?.();
      document.removeEventListener("click", click, true);
      navigation?.removeEventListener("navigate", traverse);
    };
  }, [dirty, navigate, register, storefront]);

  return (continueTo: () => void) => {
    bypass.current = true;
    try { continueTo(); } finally { bypass.current = false; }
  };
}
