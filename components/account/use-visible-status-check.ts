"use client";

import { useEffect, useEffectEvent } from "react";

export function useVisibleStatusCheck(key: string, enabled: boolean, check: () => void | Promise<void>, {
  delay = 0, interval = 5000, maximum = interval,
}: { delay?: number; interval?: number; maximum?: number } = {}) {
  const run = useEffectEvent(check);
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let busy = false;
    let timer = 0;
    let nextDelay = interval;
    function schedule(milliseconds: number) {
      window.clearTimeout(timer);
      if (!stopped && document.visibilityState === "visible") timer = window.setTimeout(poll, milliseconds);
    }
    async function poll() {
      if (stopped || busy || document.visibilityState !== "visible") return;
      busy = true;
      try { await run(); }
      catch { /* The caller owns its status and error display. */ }
      finally {
        busy = false;
        schedule(nextDelay);
        nextDelay = Math.min(maximum, Math.ceil(nextDelay * 1.6));
      }
    }
    function onVisible() {
      if (!busy) schedule(0);
    }
    schedule(delay);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [key, enabled, delay, interval, maximum]);
}
