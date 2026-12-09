"use client";

import { useEffect, useState } from "react";

export type CartPrice = { isValid: boolean; totalEstimatedPrice?: number; issues?: { code: string }[]; unavailable?: boolean };
type Preview = (id: string, signal: AbortSignal) => Promise<CartPrice | undefined>;
type CartPrices = { prices: Record<string, CartPrice>; pending: string[] };

export function useCartPrices(ids: readonly string[], preview: Preview): CartPrices {
  const key = ids.join(":");
  const [data, setData] = useState<CartPrices & { owner: Preview; key: string }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(":");
    let index = 0;
    async function load() {
      while (!controller.signal.aborted && index < ids.length) {
        const id = ids[index++];
        setData((previous) => {
          const current = previous?.owner === preview && previous.key === key ? previous : undefined;
          return { owner: preview, key, prices: current?.prices ?? {}, pending: [...(current?.pending ?? []), id] };
        });
        const price = await preview(id, controller.signal).catch(() => ({ isValid: false, unavailable: true }));
        if (!controller.signal.aborted) setData((previous) => ({
          owner: preview, key, prices: { ...previous?.prices, [id]: price ?? { isValid: false, unavailable: true } },
          pending: previous?.pending.filter((entry) => entry !== id) ?? [],
        }));
      }
    }
    const timer = window.setTimeout(() => { void load(); void load(); }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, preview]);
  return data?.owner === preview && data.key === key ? data : { prices: {}, pending: [] };
}
