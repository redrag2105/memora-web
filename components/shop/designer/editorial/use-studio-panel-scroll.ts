"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

export function useStudioPanelScroll(body: RefObject<HTMLDivElement | null>, scope: string | undefined, view: string, active: boolean) {
  const previous = useRef<{ scope: string | undefined; view: string; top: number }>(undefined);

  useLayoutEffect(() => {
    const panel = body.current;
    if (!panel || !active) return;
    const key = scope && `memora:studio-panel:${scope}`;
    const last = previous.current;
    let top = last && last.scope === scope && last.view === view ? last.top : 0;
    if (key && last?.scope !== scope) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (saved?.view === view && Number.isFinite(saved.top) && saved.top >= 0) top = saved.top;
      } catch { /* Start at the top when no valid position is available. */ }
    }
    const position = { scope, view, top };
    previous.current = position;
    panel.scrollTop = top;

    const remember = () => {
      if (!key) return;
      try { sessionStorage.setItem(key, JSON.stringify({ view, top: position.top })); }
      catch { /* Storage is optional for panel navigation. */ }
    };
    let timer: number | undefined;
    const onScroll = () => {
      if (!["auto", "scroll"].includes(getComputedStyle(panel).overflowY)) return;
      position.top = panel.scrollTop;
      window.clearTimeout(timer);
      timer = window.setTimeout(remember, 180);
    };
    if (["auto", "scroll"].includes(getComputedStyle(panel).overflowY)) remember();
    panel.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", remember);
    return () => {
      window.clearTimeout(timer);
      if (timer !== undefined) remember();
      panel.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", remember);
    };
  }, [active, body, scope, view]);
}
