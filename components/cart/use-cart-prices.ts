"use client";

import { useEffect, useState } from "react";

type PriceReview = { isValid: boolean; totalEstimatedPrice?: number; issues?: { code: string }[] };
type Preview = (id: string, signal: AbortSignal) => Promise<PriceReview | undefined>;

export function useCartPrices(ids: readonly string[], preview: Preview) {
  const key = ids.join(":");
  const [data, setData] = useState<{ owner: Preview; prices: Record<string, PriceReview> }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(":");
    let index = 0;
    async function load() {
      while (!controller.signal.aborted && index < ids.length) {
        const id = ids[index++];
        try {
          const price = await preview(id, controller.signal);
          if (price && !controller.signal.aborted) setData((previous) => ({
            owner: preview, prices: { ...(previous?.owner === preview ? previous.prices : {}), [id]: price },
          }));
        } catch {
          // The saved estimate stays visible. Checkout still validates the selected drafts.
        }
      }
    }
    const timer = window.setTimeout(() => { void load(); void load(); }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, preview]);
  return data?.owner === preview ? data.prices : {};
}
