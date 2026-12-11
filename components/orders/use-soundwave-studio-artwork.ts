"use client";

import { useEffect, useMemo, useState } from "react";
import type { z } from "zod";
import type { designPreview } from "@/lib/account-design-review";
import { studioSampleLimit, type StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import type { SoundwaveStyle } from "@/lib/soundwave-audio";

export type SoundwaveStageArtwork = { preview: StudioEngravingPreview; label: string };
type SignedPreview = z.output<typeof designPreview>;

async function readSvg(response: Response) {
  const reader = response.body?.getReader();
  if (!response.ok || !reader || Number(response.headers.get("content-length")) > studioSampleLimit) {
    await reader?.cancel();
    throw new Error("Engraving artwork unavailable");
  }
  const decoder = new TextDecoder();
  let total = 0;
  let svg = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return svg + decoder.decode();
      total += value.byteLength;
      if (total > studioSampleLimit) {
        await reader.cancel();
        throw new Error("Engraving artwork exceeds preview size");
      }
      svg += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

export function useFingerprintStudioSvg(url?: string) {
  const [result, setResult] = useState<{ url: string; svg: string }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => { controller.abort(); setResult(undefined); }, 295_000);
    void fetch(url, { credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) })
      .then(readSvg).then((svg) => { if (!controller.signal.aborted) setResult({ url, svg }); }).catch(() => undefined);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [url]);
  return url && result?.url === url ? result.svg : undefined;
}

export function useSoundwaveStudioArtwork(style: SoundwaveStyle, saved?: SignedPreview) {
  const [loaded, setLoaded] = useState<{ url: string; hash: string; version: string; svg?: string }>();
  const url = saved?.svgUrl;
  const hash = saved?.placementHash;
  const version = saved?.ringItemVersionId;
  const stored = loaded?.url === url && loaded?.hash === hash && loaded?.version === version ? loaded : undefined;
  const alreadyLoaded = Boolean(stored?.svg);
  useEffect(() => {
    if (!url || !hash || !version || alreadyLoaded) return;
    const controller = new AbortController();
    void fetch(url, { credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) })
      .then(readSvg)
      .then((svg) => { if (!controller.signal.aborted) setLoaded({ url, hash, version, svg }); })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ url, hash, version }); });
    return () => controller.abort();
  }, [alreadyLoaded, hash, url, version]);

  return useMemo<SoundwaveStageArtwork | undefined>(() => {
    if (!stored?.svg) return saved && !stored ? { preview: { kind: "soundwave", status: "loading" }, label: "Loading saved engraving" } : undefined;
    const name = "Saved engraving";
    return { preview: { kind: "soundwave", status: "ready", artwork: { kind: "soundwave", code: style, name, sampleSvg: stored.svg } }, label: name };
  }, [saved, stored, style]);
}
