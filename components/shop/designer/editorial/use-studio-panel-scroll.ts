"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const maxViews = 32;
type Positions = Map<string, number>;

function readPositions(key?: string): Positions {
  const positions = new Map<string, number>();
  if (!key) return positions;
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) ?? "null");
    const entries: unknown[] = Array.isArray(stored?.positions) ? stored.positions.slice(-maxViews) : [[stored?.view, stored?.top]];
    for (const entry of entries) {
      if (Array.isArray(entry) && typeof entry[0] === "string" && Number.isFinite(entry[1]) && entry[1] >= 0) {
        positions.set(entry[0], entry[1]);
      }
    }
  } catch { /* Storage is optional for panel navigation. */ }
  return positions;
}

export function useStudioPanelScroll(body: RefObject<HTMLDivElement | null>, scope: string | undefined, view: string, active: boolean) {
  const cache = useRef<{ scope: string | undefined; positions: Positions }>(undefined);

  useLayoutEffect(() => {
    const panel = body.current;
    if (!panel || !active) return;
    const key = scope && `memora:studio-panel:${scope}`;
    if (!cache.current || cache.current.scope !== scope) cache.current = { scope, positions: readPositions(key) };
    const { positions } = cache.current;
    panel.scrollTop = positions.get(view) ?? 0;

    const remember = () => {
      if (!key) return;
      try { sessionStorage.setItem(key, JSON.stringify({ positions: Array.from(positions) })); }
      catch { /* Storage is optional for panel navigation. */ }
    };
    const capture = () => {
      if (!["auto", "scroll"].includes(getComputedStyle(panel).overflowY) || panel.scrollHeight <= panel.clientHeight) return false;
      positions.delete(view);
      positions.set(view, panel.scrollTop);
      if (positions.size > maxViews) {
        const oldest = positions.keys().next().value;
        if (oldest !== undefined) positions.delete(oldest);
      }
      return true;
    };
    let timer: number | undefined;
    const onScroll = () => {
      if (!capture()) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(remember, 180);
    };
    const pagehide = () => { capture(); remember(); };
    panel.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", pagehide);
    return () => {
      window.clearTimeout(timer);
      if (timer !== undefined) remember();
      panel.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", pagehide);
    };
  }, [active, body, scope, view]);
}
