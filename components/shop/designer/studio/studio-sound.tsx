"use client";

import { Volume2, VolumeX } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Clip = "score" | "tap" | "silk";

function createPlayer() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  const clips = new Map<Clip, AudioBuffer>();
  const abort = new AbortController();
  let lastCue = -Infinity;
  let releaseCue: (() => void) | undefined;
  let suspendTimer: number | undefined;

  function play(name: Clip, level: number) {
    const buffer = clips.get(name);
    if (!buffer) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = level;
    source.buffer = buffer;
    source.loop = name === "score";
    if (name === "score") source.connect(gain);
    else {
      const warmth = context.createBiquadFilter();
      warmth.type = "lowpass";
      warmth.frequency.value = name === "silk" ? 2350 : 2800;
      warmth.Q.value = .35;
      source.playbackRate.value = name === "silk" ? .88 : .92;
      source.connect(warmth).connect(gain);
    }
    gain.connect(output);
    source.start();
    return () => {
      gain.gain.setTargetAtTime(0, context.currentTime, .025);
      source.stop(context.currentTime + .14);
    };
  }

  async function load(name: Clip) {
    const response = await fetch(`/showcase/studio-gateway/${name}.mp3`, { signal: abort.signal });
    if (!response.ok) throw new Error("Studio audio unavailable");
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (abort.signal.aborted) return;
    clips.set(name, buffer);
    if (name === "score") play(name, .19);
  }

  return {
    start() {
      for (const name of ["tap", "silk"] as const) void load(name).catch(() => {});
      return Promise.all([context.resume(), load("score")]);
    },
    audible(value: boolean) {
      clearTimeout(suspendTimer);
      if (value && context.state === "suspended") void context.resume().catch(() => {});
      output.gain.setTargetAtTime(value ? 1 : 0, context.currentTime, value ? .18 : .025);
      if (!value) {
        releaseCue?.();
        releaseCue = undefined;
        suspendTimer = window.setTimeout(() => { void context.suspend().catch(() => {}); }, 180);
      }
    },
    passage(event: Event) {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement) || !video.hasAttribute("data-gateway-video")) return;
      releaseCue?.();
      releaseCue = event.type === "playing" && video.currentTime < .25 ? play("silk", .23) : undefined;
    },
    feedback(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const control = event.target.closest("button, [role=radio], input[type=radio], input[type=checkbox]");
      if (!control?.closest("[data-studio-theme], [data-studio-gate]") ||
        control.matches(":disabled, [aria-disabled=true], [aria-current=step], [data-sound-switch]")) return;
      const transition = control.matches("[data-studio-panel-action], [data-ruler-control]");
      if (context.currentTime - lastCue < .28) return;
      lastCue = context.currentTime;
      releaseCue?.();
      releaseCue = transition ? play("silk", .095) : play("tap", .09);
    },
    close() {
      clearTimeout(suspendTimer);
      abort.abort();
      void context.close();
    },
  };
}

const Sound = createContext<{ enabled: boolean; toggle: () => void; quiet: (paused: boolean) => void; paused: boolean }>({
  enabled: false, toggle: () => {}, quiet: () => {}, paused: false,
});

export function StudioSoundProvider({ active, children }: { active: boolean; children: ReactNode }) {
  const player = useRef<ReturnType<typeof createPlayer> | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [paused, quiet] = useState(false);
  const [failed, setFailed] = useState(false);

  function toggle() {
    if (enabled) {
      setEnabled(false);
      return;
    }
    setFailed(false);
    try {
      if (!player.current) {
        const instance = player.current = createPlayer();
        void instance.start().catch(() => {
          if (player.current !== instance) return;
          instance.close();
          player.current = null;
          setEnabled(false);
          setFailed(true);
        });
      }
      setEnabled(true);
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    if (!active || !enabled || paused || !player.current) return;
    const instance = player.current;
    const sync = () => instance.audible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("click", instance.feedback, true);
    document.addEventListener("playing", instance.passage, true);
    document.addEventListener("pause", instance.passage, true);
    return () => {
      instance.audible(false);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("click", instance.feedback, true);
      document.removeEventListener("playing", instance.passage, true);
      document.removeEventListener("pause", instance.passage, true);
    };
  }, [active, enabled, paused]);

  useEffect(() => () => {
    player.current?.close();
    player.current = null;
  }, []);

  return <Sound.Provider value={{ enabled, toggle, quiet, paused }}>
    {children}
    {failed && active && <span role="status" className="sr-only">Studio sound unavailable. Try again.</span>}
  </Sound.Provider>;
}

export function useQuietStudio(recordingEditor: boolean) {
  const { quiet } = useContext(Sound);
  useEffect(() => {
    if (!recordingEditor) return;
    quiet(true);
    return () => quiet(false);
  }, [quiet, recordingEditor]);
}

export function StudioSoundSwitch({ className }: { className?: string }) {
  const { enabled, toggle, paused } = useContext(Sound);
  const Icon = enabled && !paused ? Volume2 : VolumeX;
  const label = paused ? "Studio sound paused for audio editing" : "Studio sound";
  return <button type="button" data-sound-switch aria-label={label} title={label} aria-pressed={enabled}
    disabled={paused} onClick={toggle} className={`inline-grid size-11 shrink-0 place-items-center rounded-full border border-current/30 disabled:opacity-60 ${className ?? ""}`}>
    <Icon size={18} aria-hidden />
  </button>;
}
