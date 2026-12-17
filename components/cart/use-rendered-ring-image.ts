"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";

export function useRenderedRingImage(scene: DesignThumbnailScene | undefined, size: 384 | 768 = 384) {
  const [result, setResult] = useState<{ key: string; url?: string }>();
  const key = scene && `${size}:${scene.key}`;
  const readScene = useEffectEvent(() => scene);

  useEffect(() => {
    const current = readScene();
    if (!current || !key) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let url: string | undefined;
    void import("./studio-thumbnail-renderer").then(({ renderDesignThumbnail }) => {
      if (cancelled) return;
      dispose = renderDesignThumbnail(current, (blob) => {
        if (cancelled) return;
        url = blob ? URL.createObjectURL(blob) : undefined;
        setResult({ key, url });
      }, size);
    }).catch(() => {
      if (!cancelled) setResult({ key });
    });
    return () => {
      cancelled = true;
      dispose?.();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, size]);

  const current = key && result?.key === key ? result : undefined;
  return {
    url: current?.url,
    loading: Boolean(key && !current),
    onError: () => setResult((previous) => previous?.key === key && key ? { key } : previous),
  };
}
