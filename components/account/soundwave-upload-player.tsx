"use client";

import { Pause, Play, Repeat2, RotateCcw } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

const control = "size-10 shrink-0 rounded-full p-0";
const peakCount = 72;

export function recordingPeaks(buffer: AudioBuffer) {
  const peaks = Array<number>(peakCount).fill(0);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < peakCount; index++) {
      const start = Math.floor(index * samples.length / peakCount);
      const end = Math.floor((index + 1) * samples.length / peakCount);
      let peak = peaks[index];
      for (let sample = start; sample < end; sample += 4) peak = Math.max(peak, Math.abs(samples[sample]));
      peaks[index] = peak;
    }
  }
  const scale = Math.max(...peaks, 0.01);
  return peaks.map((peak) => Math.max(0.08, peak / scale));
}

function recordingTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}


export function SoundwavePlayback({ src, duration, peaks, children }: {
  src: string; duration: number; peaks?: number[]; children?: ReactNode;
}) {
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement>(null);

  function seek(ms: number) {
    if (!audio.current || !Number.isFinite(audio.current.duration)) return;
    audio.current.currentTime = ms / 1000;
    setPosition(ms);
  }

  async function togglePlayback() {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    setError("");
    try {
      await player.play();
    } catch (cause) {
      if (audio.current === player && !(cause instanceof DOMException && cause.name === "AbortError")) {
        setError("Playback could not start. Try playing the recording again.");
      }
    }
  }

  return <>
      <audio ref={audio} src={src} preload={peaks ? "auto" : "metadata"} loop={loop}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setPosition(Math.min(duration, event.currentTarget.currentTime * 1000))} />
      <div className="mt-3 rounded-lg border border-customer-border/25 bg-customer-surface px-3 py-2.5">
        <div className="relative rounded focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-customer-ink">
          {peaks ? <div aria-hidden className="flex h-14 items-center gap-px sm:gap-[2px]">
            {peaks.map((peak, index) => <span key={index}
              className={`min-w-0 flex-1 rounded-full ${index / peaks.length < position / duration ? "bg-customer-ink" : "bg-customer-muted/40"}`}
              style={{ height: `${peak * 100}%` }} />)}
          </div> : <div className="flex h-8 items-center" aria-hidden>
            <div className="h-1 w-full overflow-hidden rounded-full bg-customer-muted/30">
              <div className="h-full rounded-full bg-customer-ink" style={{ width: `${position / duration * 100}%` }} />
            </div>
          </div>}
          <input type="range" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Playback position" aria-valuetext={`${recordingTime(position)} of ${recordingTime(duration)}`}
            min={0} max={duration} step="any" value={position} onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              seek(Math.min(duration, Math.max(0, position + (event.key === "ArrowRight" ? 1000 : -1000))));
            }} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-customer-muted tabular-nums" aria-hidden>
          <span>{recordingTime(position)}</span><span>{recordingTime(duration)}</span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" role="group" aria-label="Recording controls">
          <Button type="button" variant="customer-primary" className={control} aria-label={playing ? "Pause recording" : "Play recording"}
            onClick={() => void togglePlayback()}>{playing ? <Pause aria-hidden size={17} /> : <Play aria-hidden size={17} />}</Button>
          <Button type="button" variant="customer-secondary" className={control} aria-label="Back to start"
            onClick={() => seek(0)}><RotateCcw aria-hidden size={16} /></Button>
          <Button type="button" variant="customer-secondary" className={`${control} aria-pressed:border-customer-ink aria-pressed:bg-ring-accent/25`}
            aria-label="Loop recording" aria-pressed={loop} onClick={() => setLoop(!loop)}><Repeat2 aria-hidden size={16} /></Button>
        </div>
        {children}
      </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
  </>;
}
