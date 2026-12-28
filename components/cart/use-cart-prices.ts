"use client";

import { useEffect, useState } from "react";

export type CartPrice = { isValid: boolean; totalEstimatedPrice?: number; issues?: { code: string }[]; unavailable?: boolean };
type Preview = (id: string, signal: AbortSignal) => Promise<CartPrice | undefined>;
type CartPrices = { prices: Record<string, CartPrice>; pending: string[]; retry: () => void };

export function useCartPrices(ids: readonly string[], preview: Preview): CartPrices {
  const key = ids.join(":");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Pick<CartPrices, "prices"> & { owner: Preview; key: string; revision: number }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(":");
    let index = 0;
    async function load() {
      while (!controller.signal.aborted && index < ids.length) {
        const id = ids[index++];
        const price = await preview(id, controller.signal).catch(() => ({ isValid: false, unavailable: true }));
        if (!controller.signal.aborted) setData((previous) => {
          const current = previous?.owner === preview && previous.key === key && previous.revision === revision ? previous.prices : {};
          return { owner: preview, key, revision, prices: { ...current, [id]: price ?? { isValid: false, unavailable: true } } };
        });
      }
    }
    const timer = window.setTimeout(() => { void load(); void load(); }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, preview, revision]);
  const prices = data?.owner === preview && data.key === key && data.revision === revision ? data.prices : {};
  return { prices, pending: ids.filter((id) => !prices[id]), retry: () => setRevision((current) => current + 1) };
}
