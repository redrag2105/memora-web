"use client";

import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./memory-lens-closing.module.css";

const mediaRoot = "/showcase/memory-lens";

function loadFilm(video: HTMLVideoElement) {
  if (video.hasAttribute("src")) return;
  video.src = mediaRoot + "/memora-ar-phone-promo.mp4";
}

function playbackInterrupted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function durationLabel(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

export function MemoryLensClosing() {
  const frame = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const progress = useRef<HTMLProgressElement>(null);
  const playbackRequested = useRef(false);
  const resumeMutedPlayback = useRef(false);
  const [duration, setDuration] = useState<number>();
  const [state, setState] = useState<"ready" | "playing" | "paused" | "ended" | "error">("ready");
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const media = film.current;
    const scene = frame.current;
    if (!media || !scene) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
        if (!reducedMotion.matches && !network?.saveData) media.preload = "auto";
        loadFilm(media);
        preload.disconnect();
      }
    }, { rootMargin: "1000px 0px" });
    let idle = 0;
    let sectionVisible = false;
    const startAutomatically = () => {
      if (!sectionVisible || document.hidden || reducedMotion.matches ||
        (playbackRequested.current && !resumeMutedPlayback.current)) return;
      playbackRequested.current = true;
      resumeMutedPlayback.current = false;
      loadFilm(media);
      void media.play().catch((error: unknown) => {
        if (playbackInterrupted(error) || (error instanceof DOMException && error.name === "NotAllowedError")) return;
        setState("error");
      });
    };
    const suspendPlayback = () => {
      if (media.paused) return;
      resumeMutedPlayback.current = media.muted && !media.ended;
      media.pause();
    };

    // Give the scroll compositor priority over decoder startup. A deliberate
    // Play click bypasses this quiet period, as does a user-initiated replay.
    const schedule = () => {
      clearTimeout(idle);
      if (sectionVisible && !document.hidden && !reducedMotion.matches &&
        (!playbackRequested.current || resumeMutedPlayback.current)) {
        idle = window.setTimeout(startAutomatically, 150);
      }
    };
    const playback = new IntersectionObserver(([entry]) => {
      sectionVisible = entry.intersectionRatio >= .5;
      if (sectionVisible) window.addEventListener("scroll", schedule, { passive: true });
      else window.removeEventListener("scroll", schedule);
      if (entry.intersectionRatio < .25) suspendPlayback();
      schedule();
    }, { threshold: [.25, .5] });
    const syncVisibility = () => {
      if (document.hidden) suspendPlayback();
      schedule();
    };
    preload.observe(scene);
    playback.observe(scene);
    reducedMotion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      preload.disconnect();
      playback.disconnect();
      clearTimeout(idle);
      window.removeEventListener("scroll", schedule);
      reducedMotion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", syncVisibility);
      media.pause();
    };
  }, []);

  function togglePlayback() {
    const video = film.current;
    if (!video) return;
    playbackRequested.current = true;
    resumeMutedPlayback.current = false;
    if (!video.paused && !video.ended) {
      video.pause();
      return;
    }
    const bounds = frame.current?.getBoundingClientRect();
    if (bounds && Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0) < bounds.height / 4) {
      frame.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
    if (state === "error") video.removeAttribute("src");
    loadFilm(video);
    if (video.ended) video.currentTime = 0;
    void video.play().catch((error: unknown) => {
      if (playbackInterrupted(error)) return;
      setState("error");
    });
  }

  function toggleSound() {
    const video = film.current;
    if (!video) return;
    resumeMutedPlayback.current = false;
    video.muted = !video.muted;
    setMuted(video.muted);
    if (state === "ready" && video.paused) togglePlayback();
  }

  const playing = state === "playing";
  const ActionIcon = playing ? Pause : state === "ended" || state === "error" ? RotateCcw : Play;
  const action = playing ? "Pause film" : state === "ended" ? "Replay film" : state === "paused" ? "Resume film"
    : state === "error" ? "Retry film" : "Play film";

  return (
    <section id="memory-lens" className={styles.section} aria-labelledby="memory-lens-title">
      <div className={styles.layout}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Memory Lens</p>
          <h2 id="memory-lens-title">A ring that opens <em>a memory.</em></h2>
          <p className={styles.statement}>Scan a Fingerprint or SoundWave engraving on an eligible ring. The owner chooses who can open the linked memory.</p>
        </header>

        <figure className={styles.figure}>
          <div className={styles.frame} ref={frame} data-started={started && state !== "error" ? "" : undefined}>
            <Image className={styles.poster} src={mediaRoot + "/promo-poster.webp"} width={1600} height={682}
              loading="lazy" unoptimized alt="" />
            <video id="memory-lens-film" ref={film} muted={muted} playsInline preload="metadata" aria-label="Memory Lens film"
              aria-describedby="memory-lens-caption"
              onLoadedMetadata={({ currentTarget }) => setDuration(currentTarget.duration)}
              onTimeUpdate={({ currentTarget }) => {
                if (progress.current && currentTarget.duration > 0) {
                  progress.current.value = currentTarget.currentTime / currentTarget.duration;
                }
              }}
              onPlaying={() => { setStarted(true); setState("playing"); }}
              onPause={({ currentTarget }) => {
                if (!currentTarget.ended) setState((previous) => previous === "playing" ? "paused" : previous);
              }}
              onEnded={() => setState("ended")}
              onError={() => setState("error")} />
          </div>
          <div className={styles.playback}>
            <button type="button" onClick={togglePlayback} aria-controls="memory-lens-film">
              <span className={styles.icon}><ActionIcon size={15} strokeWidth={1.65} aria-hidden /></span>
              {action}
            </button>
            <progress className={styles.progress} ref={progress} value={0} aria-label="Film progress" />
            <span className={styles.duration}>{duration === undefined ? "" : durationLabel(duration)}</span>
            <button type="button" className={styles.sound} onClick={toggleSound} aria-label={muted ? "Unmute film" : "Mute film"}
              aria-controls="memory-lens-film">
              {muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
            </button>
          </div>
          <figcaption id="memory-lens-caption" className={styles.caption}>
            <span role="status">{state === "error" ? "The film is unavailable. Try again." : "Memory Lens promotional film."}</span>
            <span>Requires an activated Digital Memory.</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
