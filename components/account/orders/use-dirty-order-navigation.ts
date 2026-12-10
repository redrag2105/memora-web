"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useStorefrontNavigation } from "@/components/page-transition-layer";

type HistoryNavigation = EventTarget & {
  traverseTo(key: string): { finished: Promise<unknown> };
  currentEntry?: { index: number };
  entries(): { index: number; url?: string }[];
};
type HistoryTraverse = Event & { navigationType: string; destination: { sameDocument: boolean; key: string } };
const browserNavigation = () => (window as Window & { navigation?: HistoryNavigation }).navigation;

export function backToRingFolio(href: string, fallback: () => void) {
  const navigation = browserNavigation();
  const current = navigation?.currentEntry?.index;
  const previous = navigation?.entries().find((entry) => entry.index === (current ?? 0) - 1);
  if (previous?.url === new URL(href, window.location.origin).href) window.history.back();
  else fallback();
}

export function useDirtyOrderNavigation(dirty: boolean, requestLeave: (continueTo: () => void) => void) {
  const navigate = useStorefrontNavigation();
  const allowed = useRef(false);
  const ask = useEffectEvent(requestLeave);

  useEffect(() => {
    allowed.current = false;
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (allowed.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (!navigate || allowed.current || !(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self") ||
          link.hasAttribute("download") || link.hasAttribute("data-order-navigation")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      event.preventDefault();
      ask(() => navigate(url.pathname + url.search + url.hash));
    };
    const traverse = (event: Event) => {
      const { navigationType, destination } = event as HistoryTraverse;
      if (allowed.current || navigationType !== "traverse" || !destination.sameDocument || !event.cancelable) return;
      event.preventDefault();
      ask(() => { void navigation?.traverseTo(destination.key).finished.catch(() => undefined); });
    };
    const navigation = browserNavigation();
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", click, true);
    navigation?.addEventListener("navigate", traverse);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", click, true);
      navigation?.removeEventListener("navigate", traverse);
    };
  }, [dirty, navigate]);

  return (continueTo: () => void) => {
    allowed.current = true;
    continueTo();
  };
}
