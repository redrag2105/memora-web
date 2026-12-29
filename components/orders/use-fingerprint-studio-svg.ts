"use client";

import { useEffect, useState } from "react";
import { studioSampleLimit } from "@/lib/catalog/studio-engraving";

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
