"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Pause, Play } from "lucide-react";
import { accountClient } from "@/lib/account-client";
import { maxSoundwaveBytes } from "@/lib/account-soundwave";
import { memoryPosterViewHeader } from "@/lib/memory-kit";
import { memoryOwnerExperience } from "@/lib/memory-owner-experience";
import { recordingTime } from "@/components/orders/soundwave-timeline";
import type { z } from "zod";
import styles from "./memory-showcase.module.css";

type Ready = Extract<z.output<typeof memoryOwnerExperience>, { state: "ready" }>;

export function useMemoryExperience(cardId: string, orderId: string | undefined, posterView: string | undefined) {
  const [result, setResult] = useState<{ endpoint: string; posterView: string; media?: Ready }>();
  const [checking, setChecking] = useState(false);
  const active = useRef<AbortController>(null);
  const endpoint = `/api/account/memory/experience?${new URLSearchParams({ card: cardId, ...(orderId && { order: orderId }) })}`;
  const read = useCallback(async (): Promise<Ready | undefined> => {
    if (!posterView) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setChecking(true);
    const request = () => fetch(endpoint, {
      cache: "no-store", credentials: "same-origin", redirect: "error",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
      headers: { [memoryPosterViewHeader]: posterView },
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      if (!response.ok) throw new Error("Memory tools unavailable");
      const payload = memoryOwnerExperience.parse(await response.json());
      if (controller.signal.aborted) return;
      if (payload.state !== "ready") throw new Error("Memory tools require access");
      setResult({ endpoint, posterView, media: payload });
      return payload;
    } catch {
      if (!controller.signal.aborted) setResult({ endpoint, posterView });
    } finally {
      if (active.current === controller) {
        active.current = null;
        if (!controller.signal.aborted) setChecking(false);
      }
    }
  }, [endpoint, posterView]);

  useEffect(() => {
    const id = window.setTimeout(() => void read(), 0);
    return () => { window.clearTimeout(id); active.current?.abort(); };
  }, [read]);

  const current = result?.endpoint === endpoint && result.posterView === posterView ? result : undefined;
  return { endpoint, media: current?.media, checking, unavailable: Boolean(current && !current.media), read };
}

export function MemoryVinyl({ endpoint, view, renew }: {
  endpoint: string; view: Ready["view"]; renew: () => Promise<Ready | undefined>;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const src = useRef<string>(undefined);
  const active = useRef<AbortController>(null);
  const [loadedUntil, setLoadedUntil] = useState(0);
  const [pending, setPending] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const player = audio.current;
    const pause = () => { if (document.hidden) player?.pause(); };
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      active.current?.abort();
      player?.pause();
      if (src.current) URL.revokeObjectURL(src.current);
      src.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (!loadedUntil) return;
    const id = window.setTimeout(() => {
      const player = audio.current;
      player?.pause();
      player?.removeAttribute("src");
      player?.load();
      if (src.current) URL.revokeObjectURL(src.current);
      src.current = undefined;
      setDuration(0);
      setPosition(0);
      setPlaying(false);
    }, Math.max(loadedUntil - Date.now(), 0));
    return () => window.clearTimeout(id);
  }, [loadedUntil]);

  async function toggle() {
    const player = audio.current;
    if (!player || active.current) return;
    if (!player.paused) { player.pause(); return; }
    setError("");
    if (src.current && loadedUntil > Date.now()) {
      void player.play().catch(() => setError("Playback could not start. Try again."));
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    try {
      const request = (proof: Ready["view"]) => fetch(`${endpoint}&view=audio`, {
        cache: "no-store", credentials: "same-origin", redirect: "error",
        headers: { "X-Memory-AR-View": proof.view },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
      });
      let proof = view.expiresAt > Date.now() ? view : (await renew())?.view;
      if (!proof) throw new Error("Recording access expired");
      let response = await request(proof);
      if (response.status === 401 || response.status === 403) {
        proof = (await renew())?.view;
        if (!proof) throw new Error("Recording access expired");
        response = await request(proof);
      }
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("audio/") ||
          Number(response.headers.get("Content-Length")) > maxSoundwaveBytes) throw new Error("Recording unavailable");
      const blob = await response.blob();
      if (!blob.size || blob.size > maxSoundwaveBytes || Date.now() >= proof.expiresAt) throw new Error("Recording unavailable");
      controller.signal.throwIfAborted();
      if (src.current) URL.revokeObjectURL(src.current);
      src.current = URL.createObjectURL(blob);
      setLoadedUntil(proof.expiresAt);
      player.src = src.current;
      await player.play();
    } catch { if (!controller.signal.aborted) setError("The recording could not be played. Try again."); }
    finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <div className={styles.vinyl} data-playing={playing || undefined}>
    <button type="button" className={styles.record} aria-busy={pending || undefined} disabled={pending}
      aria-label={playing ? "Pause full recording" : "Play full recording"} onClick={() => void toggle()}>
      <span className={styles.grooves} aria-hidden />
      <span className={styles.recordLabel} aria-hidden>
        {pending ? <LoaderCircle size={19} className="motion-safe:animate-spin" /> : playing ? <Pause size={20} /> : <Play size={20} />}
      </span>
    </button>
    <div className={styles.recordCaption}>
      <span>SoundWave</span>
      <span className={styles.recordDetail}>{pending ? "Loading audio…" : duration > 0
        ? `${recordingTime(position * 1000)} / ${recordingTime(duration * 1000)}`
        : "Full recording"}</span>
    </div>
    {duration > 0 && <input type="range" className={styles.seek} aria-label="Recording playback position"
      min={0} max={duration} step="0.05" value={Math.min(position, duration)} onChange={(event) => {
        if (audio.current) { audio.current.currentTime = Number(event.currentTarget.value); setPosition(audio.current.currentTime); }
      }} />}
    {error && <p role="alert" className={styles.recordError}>{error}</p>}
    <audio ref={audio} preload="none" onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
  </div>;
}
