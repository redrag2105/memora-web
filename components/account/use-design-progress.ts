"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { designProgressList, type DesignProgress } from "@/lib/catalog/design-progress";

type List = ReturnType<typeof designProgressList.parse>;

export function useDesignProgress(owner: string, enabled: boolean) {
  const [records, setRecords] = useState<List>();
  const [now, setNow] = useState(Date.now);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState("loading");
    try {
      const response = await fetch("/api/account/design-progress", {
        cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
      });
      if (!response.ok) throw new Error();
      const list = designProgressList.parse(await response.json());
      if (controller.signal.aborted) return;
      if (list.owner !== owner) throw new Error();
      setNow(Date.now());
      setRecords(list);
      setState("ready");
    } catch {
      // Preserve known locks on network failure.
      if (!controller.signal.aborted) setState("unavailable");
    }
  }, [owner]);
  useEffect(() => {
    if (!enabled) return;
    const frame = requestAnimationFrame(() => void refresh());
    window.addEventListener("focus", refresh);
    return () => {
      cancelAnimationFrame(frame);
      request.current?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [refresh, enabled]);

  useEffect(() => {
    const next = Math.min(...(records?.items ?? []).map(item =>
      "expiresAt" in item && Date.parse(item.expiresAt) > now ? Date.parse(item.expiresAt) : Infinity));
    if (Number.isFinite(next)) {
      const timer = setTimeout(() => setNow(Date.now()), Math.min(2147483647, Math.max(0, next - Date.now())));
      return () => clearTimeout(timer);
    }
  }, [records, now]);

  const apply = useCallback((next: DesignProgress) => {
    request.current?.abort();
    setNow(Date.now());
    setRecords(current => current && { owner, items: current.items.map(row => row.designKey === next.designKey &&
      row.revision === next.revision && row.updatedAt === next.updatedAt ? next : row) });
    setState("ready");
  }, [owner]);
  return { records, now, apply, refresh, state };
}
