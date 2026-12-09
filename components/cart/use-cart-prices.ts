"use client";

import { useEffect, useState } from "react";

export type CartPrice = { isValid: boolean; totalEstimatedPrice?: number; issues?: { code: string }[]; unavailable?: boolean };
type Preview = (id: string, signal: AbortSignal) => Promise<CartPrice | undefined>;

export function useCartPrices(ids: readonly string[], preview: Preview) {
  const key = ids.join(":");
  const [data, setData] = useState<{ owner: Preview; prices: Record<string, CartPrice> }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(":");
    let index = 0;
    async function load() {
      while (!controller.signal.aborted && index < ids.length) {
        const id = ids[index++];
        const price = await preview(id, controller.signal).catch(() => ({ isValid: false, unavailable: true }));
        if (price && !controller.signal.aborted) setData((previous) => ({
          owner: preview, prices: { ...(previous?.owner === preview ? previous.prices : {}), [id]: price },
        }));
      }
    }
    const timer = window.setTimeout(() => { void load(); void load(); }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, preview]);
  return data?.owner === preview ? data.prices : {};
}
