"use client";

import type { z } from "zod";
import type { privateRecording } from "@/lib/personalization-audio";
import { SoundwaveTimeline } from "./soundwave-timeline";
import { usePrivateRecording } from "./use-private-recording";

export function PrivateSoundwaveTimeline({ recording, durationMs, startMs, disabled, onChange }: {
  recording?: z.output<typeof privateRecording>; durationMs: number; startMs: number; disabled?: boolean; onChange?: (value: number) => void;
}) {
  const { audio, loading, error } = usePrivateRecording(recording);
  const decoded = audio && Math.floor(audio.duration * 1000) >= durationMs ? audio : undefined;
  return <div className="space-y-2">
    <SoundwaveTimeline key={`${recording ? new URL(recording.url).pathname : ""}/${Boolean(decoded)}`} audio={decoded} durationMs={durationMs} startMs={startMs}
      onChange={onChange} disabled={disabled} />
    {!decoded && <p role="status" className="text-sm text-customer-muted">
      {loading ? "Loading your recording…" : error ? "Playback is unavailable. Refresh the recording if the link has expired."
        : "Playback is unavailable for this recording."}
    </p>}
  </div>;
}
