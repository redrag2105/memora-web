"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";

type RenderedFrame = { key: string; scope: string; url: string };

export function useRenderedRingImage(scene: DesignThumbnailScene | undefined, size: 384 | 768 = 384, delay = 0,
  { retainWithin, enabled = true, idle = false }: { retainWithin?: string; enabled?: boolean; idle?: boolean } = {}) {
  const key = scene && `${size}:${scene.key}`;
  const scope = retainWithin ?? key;
  const [frame, setFrame] = useState<RenderedFrame>();
  const [failedKey, setFailedKey] = useState<string>();
  if (frame && frame.scope !== scope) setFrame(undefined);
  if (failedKey && failedKey !== key) setFailedKey(undefined);
  const displayed = frame?.scope === scope ? frame : undefined;
  const ownedUrls = useRef(new Set<string>());
  const readScene = useEffectEvent(() => scene);
  const readDelay = useEffectEvent(() => delay);
  const matches = useEffectEvent((candidate: string) => key === candidate && enabled);

  useEffect(() => {
    const urls = ownedUrls.current;
    return () => { urls.forEach((url) => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);

  useEffect(() => {
    for (const url of ownedUrls.current) {
      if (url === displayed?.url) continue;
      URL.revokeObjectURL(url);
      ownedUrls.current.delete(url);
    }
  }, [displayed?.url]);

  useEffect(() => {
    const current = readScene();
    if (!current || !key || !scope || !enabled || displayed?.key === key || failedKey === key) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let decoding: string | undefined;
    let idleCallback: number | undefined;
    const fail = () => { if (!cancelled && matches(key)) setFailedKey(key); };
    const render = () => {
      void import("./studio-thumbnail-renderer").then(({ renderDesignThumbnail }) => {
        if (cancelled) return;
        dispose = renderDesignThumbnail(current, (blob) => {
          if (cancelled) return;
          if (!blob) { fail(); return; }
          const url = URL.createObjectURL(blob);
          decoding = url;
          const image = new Image();
          image.src = url;
          void image.decode().then(() => {
            decoding = undefined;
            if (cancelled || !matches(key)) { URL.revokeObjectURL(url); return; }
            ownedUrls.current.add(url);
            setFailedKey(undefined);
            setFrame({ key, scope, url });
          }, () => {
            decoding = undefined;
            URL.revokeObjectURL(url);
            fail();
          });
        }, size);
      }).catch(fail);
    };
    const schedule = () => {
      if (idle && "requestIdleCallback" in window) idleCallback = window.requestIdleCallback(render, { timeout: 1200 });
      else render();
    };
    const renderDelay = readDelay();
    const timer = renderDelay ? window.setTimeout(schedule, renderDelay) : undefined;
    if (!renderDelay) schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idleCallback !== undefined) window.cancelIdleCallback(idleCallback);
      dispose?.();
      if (decoding) URL.revokeObjectURL(decoding);
    };
  }, [key, scope, size, enabled, idle, displayed?.key, failedKey]);

  return {
    url: displayed?.url,
    previous: Boolean(displayed && displayed.key !== key),
    loading: Boolean(enabled && key && key !== displayed?.key && key !== failedKey),
    onError: () => {
      if (displayed?.key === key) setFailedKey(key);
      setFrame((previous) => previous?.url === displayed?.url ? undefined : previous);
    },
  };
}
