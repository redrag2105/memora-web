"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { maxSoundwaveBytes, soundwaveAccept, type soundwaveUploadOrigin } from "@/lib/account-soundwave";
import { encodeRecordingWav, identifyAudioContainer } from "@/lib/soundwave-audio";
import { SOUNDWAVE_SEGMENT_MS } from "@/lib/soundwave-selection";
import { SoundwaveTimeline, decodeRecording, recordingTime } from "./soundwave-timeline";
import { useSoundwaveRecorder } from "./use-soundwave-recorder";
import type { z } from "zod";

type Origin = z.infer<typeof soundwaveUploadOrigin>;
type Recording = { file: File; audio: AudioBuffer; origin: Origin; durationMs: number; label: string };

export function SoundWaveSourceInput({ pending, onConfirm, onDirty, onInputChange }: {
  pending: boolean;
  onConfirm: (recording: { file: File; durationMs: number; origin: Origin }) => void;
  onDirty: (dirty: boolean) => void;
  onInputChange: () => void;
}) {
  const latest = useRef(0);
  const [choice, setChoice] = useState<"upload" | "record">("upload");
  const [recording, setRecording] = useState<Recording>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const recorder = useSoundwaveRecorder((blob) => { void prepare(blob, "IN_APP_RECORDING"); });
  const capturing = recorder.status !== "idle";
  const busy = pending || capturing || loading;

  useEffect(() => () => { latest.current++; }, []);
  useEffect(() => { onDirty(Boolean(recording || capturing || loading)); }, [recording, capturing, loading, onDirty]);

  async function prepare(blob: Blob, origin: Origin) {
    const token = ++latest.current;
    onInputChange();
    setError("");
    setRecording(undefined);
    setLoading(true);
    try {
      if (!blob.size || blob.size > maxSoundwaveBytes) throw new Error("Choose audio smaller than 10 MiB.");
      const bytes = await blob.arrayBuffer();
      let upload: File | undefined;
      if (origin === "UPLOAD" && blob instanceof File) {
        const format = identifyAudioContainer(bytes);
        if (!format) throw new Error("Choose a WAV, MP3, M4A, AAC or Ogg audio file.");
        if (format !== "audio/ogg") {
          upload = blob.type === format ? blob : new File([blob], blob.name, { type: format, lastModified: blob.lastModified });
        }
      }
      let audio = await decodeRecording(bytes).catch(() => {
        throw new Error("The recording could not be read. Try another audio file.");
      });
      if (token !== latest.current) return;
      const durationMs = Math.min(30_000, Math.floor(audio.duration * 1000));
      if (durationMs < SOUNDWAVE_SEGMENT_MS) throw new Error("Choose a recording that’s at least 3 seconds long.");
      if (origin === "UPLOAD" && audio.duration > 30) throw new Error("Choose a recording that’s 30 seconds or shorter.");
      const file = upload ?? encodeRecordingWav(audio);
      if (!upload) {
        audio = await decodeRecording(await file.arrayBuffer());
      }
      if (token !== latest.current) return;
      if (file.size > maxSoundwaveBytes) throw new Error("Choose audio no larger than 10 MiB.");
      setRecording({ file, audio, origin, durationMs, label: blob instanceof File ? blob.name : file.name });
    } catch (cause) {
      if (token === latest.current) setError(cause instanceof Error ? cause.message : "This recording could not be read.");
    } finally { if (token === latest.current) setLoading(false); }
  }

  return <div className="min-w-0 space-y-5">
    <div role="group" aria-label="Audio source" className={recording ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2"}>
      {([{ id: "upload", label: "Upload audio", Icon: Upload }, { id: "record", label: "Record audio", Icon: Mic }] as const)
        .map(({ id, label, Icon }) => <Button key={id} type="button" variant="customer-secondary" size="customer"
          aria-pressed={id === choice} disabled={busy} onClick={() => {
            if (id === choice) return;
            setChoice(id);
            setRecording(undefined);
            setError("");
            recorder.clearError();
            onInputChange();
          }}
          className="justify-start bg-customer-surface/80 aria-pressed:border-ring-primary aria-pressed:bg-ring-accent/12">
          <Icon aria-hidden />{label}
        </Button>)}
    </div>
    {choice === "upload" ? <div className="grid justify-items-start gap-2"
      onDragOver={(event) => { event.preventDefault(); }} onDrop={(event) => {
        event.preventDefault();
        if (!busy && event.dataTransfer.files[0]) void prepare(event.dataTransfer.files[0], "UPLOAD");
      }}>
      <label className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "cursor-pointer focus-within:outline-2" })}>
        {recording ? "Replace with an audio file" : "Choose an audio file"}
        <input type="file" disabled={busy} aria-label="Choose audio file" accept={soundwaveAccept} className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void prepare(file, "UPLOAD");
          }} />
      </label>
      {!recording && <p className="text-sm text-customer-muted">WAV, MP3, M4A, AAC or Ogg · 3–30 seconds · 10 MiB max</p>}
    </div> : <div className="flex flex-wrap items-center gap-2">
      {recorder.status === "recording" || recorder.status === "paused" ? <>
        <output aria-label="Elapsed recording time" className="me-2 tabular-nums">{recordingTime(recorder.elapsed)}</output>
        <Button type="button" variant="customer-secondary" size="customer" onClick={recorder.togglePause}>
          {recorder.status === "paused" ? "Resume recording" : "Pause recording"}
        </Button>
        <Button type="button" variant="customer-primary" size="customer" onClick={recorder.stop}>Stop recording</Button>
      </> : <Button type="button" variant="customer-secondary" size="customer" disabled={busy} onClick={() => { onInputChange(); setError(""); void recorder.start(); }}>
        {recorder.status === "requesting" ? "Requesting microphone…" : recorder.status === "stopping" ? "Finishing recording…" : recording ? "Record again" : "Start recording"}
      </Button>}
      {recorder.error && <p role="alert" className="basis-full text-sm text-customer-error">{recorder.error}</p>}
    </div>}
    {loading && <p role="status" className="text-sm text-customer-muted">Preparing audio…</p>}
    {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
    {recording && !capturing && <div className="space-y-4">
      <p className="truncate text-sm font-medium" title={recording.label}>{recording.label}</p>
      <SoundwaveTimeline audio={recording.audio} durationMs={recording.durationMs} startMs={0} fullRecording disabled={pending} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="customer-primary" size="customer" disabled={pending}
          onClick={() => onConfirm({ file: recording.file, origin: recording.origin, durationMs: recording.durationMs })}>Upload recording</Button>
        <Button type="button" variant="customer-tertiary" size="customer" disabled={pending}
          onClick={() => { setRecording(undefined); setError(""); onInputChange(); }}>Discard recording</Button>
      </div>
    </div>}
  </div>;
}
