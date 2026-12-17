"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";

export function useRenderedRingImage(scene: DesignThumbnailScene | undefined, size: 384 | 768 = 384, delay = 0) {
  const key = scene && `${size}:${scene.key}`;
  const [result, setResult] = useState<{ key?: string; settled?: boolean; url?: string }>({ key });
  // Leaving the viewport releases the old object URL. Revisiting the same scene must render a fresh URL.
  if (result.key !== key) setResult({ key });
  const readScene = useEffectEvent(() => scene);
  const readDelay = useEffectEvent(() => delay);

  useEffect(() => {
    const current = readScene();
    if (!current || !key) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let url: string | undefined;
    const render = () => {
      void import("./studio-thumbnail-renderer").then(({ renderDesignThumbnail }) => {
        if (cancelled) return;
        dispose = renderDesignThumbnail(current, (blob) => {
          if (cancelled) return;
          url = blob ? URL.createObjectURL(blob) : undefined;
          setResult({ key, url, settled: true });
        }, size);
      }).catch(() => {
        if (!cancelled) setResult({ key, settled: true });
      });
    };
    const renderDelay = readDelay();
    const timer = renderDelay ? window.setTimeout(render, renderDelay) : undefined;
    if (!renderDelay) render();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      dispose?.();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, size]);

  const current = key && result.key === key ? result : undefined;
  return {
    url: current?.url,
    loading: Boolean(key && !current?.settled),
    onError: () => setResult((previous) => previous.key === key && key ? { key, settled: true } : previous),
  };
}
