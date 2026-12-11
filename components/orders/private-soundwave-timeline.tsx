"use client";

import type { z } from "zod";
import type { privateRecording } from "@/lib/personalization-audio";
import { SoundwaveTimeline } from "./soundwave-timeline";
import { usePrivateRecording } from "./use-private-recording";

export function PrivateSoundwaveTimeline({ recording, durationMs, startMs, disabled, onChange, onDragging, showApproximation, style }: {
  recording?: z.output<typeof privateRecording>; durationMs: number; startMs: number; disabled?: boolean; onChange?: (value: number) => void;
  onDragging?: (value: boolean) => void; showApproximation?: boolean; style?: "CLASSIC" | "HAIRLINE" | "OSCILLOSCOPE";
}) {
  const { audio, loading, error } = usePrivateRecording(recording);
  const decoded = audio && Math.floor(audio.duration * 1000) >= durationMs ? audio : undefined;
  return <div className="space-y-2">
    <SoundwaveTimeline key={`${recording ? new URL(recording.url).pathname : ""}/${Boolean(decoded)}`} audio={decoded} durationMs={durationMs} startMs={startMs}
      onChange={onChange} onDragging={onDragging} disabled={disabled} />
    {decoded && showApproximation && <ApproximateWaveform audio={decoded} startMs={startMs} style={style} />}
    {!decoded && <p role="status" className="text-sm text-customer-muted">
      {loading ? "Loading your recording…" : error ? "Playback is unavailable. Refresh the recording if the link has expired."
        : "Playback is unavailable for this recording."}
    </p>}
  </div>;
}

function ApproximateWaveform({ audio, startMs, style }: {
  audio: AudioBuffer; startMs: number; style?: "CLASSIC" | "HAIRLINE" | "OSCILLOSCOPE";
}) {
  const samples = audio.getChannelData(0);
  const first = Math.floor(startMs * audio.sampleRate / 1000);
  const columns = 80;
  const stride = Math.floor(audio.sampleRate * 3 / columns);
  const peaks = Array.from({ length: columns }, (_, column) => {
    let peak = 0;
    const offset = first + column * stride;
    for (let i = offset; i < Math.min(samples.length, offset + stride); i += 8) peak = Math.max(peak, Math.abs(samples[i]));
    return Math.max(0.04, peak);
  });
  const maximum = Math.max(...peaks, 0.25);
  return <figure className="rounded-lg border border-customer-border/35 bg-ring-background-warm p-3">
    <figcaption className="text-sm text-customer-muted">Approximate engraving preview</figcaption>
    <svg viewBox="0 0 320 56" className="mt-2 h-16 w-full" aria-hidden="true" fill="none" stroke="currentColor">
      {style === "OSCILLOSCOPE" ? <polyline points={peaks.map((peak, index) => `${index * 4 + 2},${28 + (index % 2 ? 1 : -1) * 24 * peak / maximum}`).join(" ")} />
        : peaks.map((peak, index) => <line key={index} x1={index * 4 + 2} x2={index * 4 + 2}
          y1={28 - 24 * peak / maximum} y2={28 + 24 * peak / maximum} strokeWidth={style === "HAIRLINE" ? 0.8 : 2} strokeLinecap="round" />)}
    </svg>
  </figure>;
}
