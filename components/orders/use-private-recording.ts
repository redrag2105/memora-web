"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { z } from "zod";
import type { privateRecording } from "@/lib/personalization-audio";
import { maxSoundwaveBytes } from "@/lib/account-soundwave";
import { decodeRecording } from "./soundwave-timeline";

async function boundedAudio(response: Response) {
  const reader = response.body?.getReader();
  if (!reader || !response.ok || Number(response.headers.get("content-length")) > maxSoundwaveBytes) throw new Error("Audio unavailable");
  const sections: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxSoundwaveBytes) { await reader.cancel(); throw new Error("Audio unavailable"); }
      sections.push(value);
    }
  } finally { reader.releaseLock(); }
  const joined = new Uint8Array(length);
  let offset = 0;
  for (const bytes of sections) { joined.set(bytes, offset); offset += bytes.length; }
  return joined.buffer;
}

export function usePrivateRecording(recording?: z.output<typeof privateRecording>) {
  const [result, setResult] = useState<{ key: string; audio?: AudioBuffer; error?: boolean }>();
  const url = recording?.url;
  const key = url?.split("?")[0];
  const expiresAt = recording?.expiresAt;
  const hasAudio = useEffectEvent((id: string) => result?.key === id && Boolean(result.audio));
  useEffect(() => {
    if (!url || !key || !expiresAt) {
      let cancelled = false;
      queueMicrotask(() => { if (!cancelled) setResult(undefined); });
      return () => { cancelled = true; };
    }
    const controller = new AbortController();
    const expire = () => { controller.abort(); setResult({ key, error: true }); };
    const timer = window.setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    const refreshVisibility = () => { if (Date.now() >= expiresAt) expire(); };
    document.addEventListener("visibilitychange", refreshVisibility);
    void (async () => {
      try {
        if (Date.now() >= expiresAt || hasAudio(key)) return;
        const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]) });
        const audio = await decodeRecording(await boundedAudio(response));
        if (!controller.signal.aborted) setResult({ key, audio });
      } catch { if (!controller.signal.aborted) setResult({ key, error: true }); }
    })();
    return () => { controller.abort(); window.clearTimeout(timer); document.removeEventListener("visibilitychange", refreshVisibility); };
  }, [url, key, expiresAt]);
  const current = result?.key === key ? result : undefined;
  return { audio: current?.audio, error: current?.error, loading: Boolean(key && !current) };
}
