"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getSoundwaveContentType, maxSoundwaveBytes, soundwaveAccept, type soundwaveUploadOrigin } from "@/lib/account-soundwave";
import { encodeRecordingWav, identifyAudioContainer } from "@/lib/soundwave-audio";
import { SOUNDWAVE_SEGMENT_MS } from "@/lib/soundwave-selection";
import { decodeRecording, recordingTime } from "./soundwave-timeline";
import { recordingPeaks, SoundwavePlayback } from "@/components/account/soundwave-upload-player";
import { useSoundwaveRecorder } from "./use-soundwave-recorder";
import type { z } from "zod";

type Origin = z.infer<typeof soundwaveUploadOrigin>;
type Recording = { file: File; url: string; peaks: number[]; origin: Origin; durationMs: number };

export function SoundWaveSourceInput({ pending, onConfirm, onDirty }: {
  pending: boolean;
  onConfirm: (recording: { file: File; durationMs: number; origin: Origin }) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const latest = useRef(0);
  const [choice, setChoice] = useState<"upload" | "record">("upload");
  const [recording, setRecording] = useState<Recording>();
  const recordingUrl = recording?.url;
  useEffect(() => () => { if (recordingUrl) URL.revokeObjectURL(recordingUrl); }, [recordingUrl]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const recorder = useSoundwaveRecorder((blob) => { void prepare(blob, "IN_APP_RECORDING"); });
  const capturing = recorder.status !== "idle";
  const busy = pending || capturing || loading;

  useEffect(() => () => { latest.current++; }, []);
  useEffect(() => { onDirty(Boolean(recording || capturing || loading)); }, [recording, capturing, loading, onDirty]);

  async function prepare(blob: Blob, origin: Origin) {
    const token = ++latest.current;
    setError("");
    setRecording(undefined);
    setLoading(true);
    try {
      if (!blob.size || blob.size > maxSoundwaveBytes) throw new Error("Choose audio smaller than 10 MiB.");
      if (origin === "UPLOAD" && (!(blob instanceof File) || !getSoundwaveContentType(blob))) {
        throw new Error("Choose a WAV, MP3, M4A or AAC file.");
      }
      const bytes = await blob.arrayBuffer();
      if (origin === "UPLOAD" && identifyAudioContainer(bytes) !== getSoundwaveContentType(blob as File)) {
        throw new Error("The file format doesn’t match its audio type. Choose a WAV, MP3, M4A or AAC recording.");
      }
      let audio = await decodeRecording(bytes).catch(() => {
        throw new Error("The recording could not be read. Try another audio file.");
      });
      if (token !== latest.current) return;
      let file = blob as File;
      if (origin === "IN_APP_RECORDING") {
        file = encodeRecordingWav(audio);
        audio = await decodeRecording(await file.arrayBuffer());
      }
      if (token !== latest.current) return;
      const durationMs = Math.floor(audio.duration * 1000);
      if (durationMs < SOUNDWAVE_SEGMENT_MS) throw new Error("Choose a recording that’s at least 3 seconds long.");
      if (durationMs > 30_000) throw new Error("Choose a recording that’s 30 seconds or shorter.");
      if (file.size > maxSoundwaveBytes) throw new Error("Choose audio no larger than 10 MiB.");
      setRecording({ file, url: URL.createObjectURL(file), peaks: recordingPeaks(audio), origin, durationMs });
    } catch (cause) {
      if (token === latest.current) setError(cause instanceof Error ? cause.message : "This recording could not be read.");
    } finally { if (token === latest.current) setLoading(false); }
  }

  return <div className="min-w-0 space-y-5">
    <div role="group" aria-label="Audio source" className={recording ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2"}>
      {([{ id: "upload", label: "Upload audio", Icon: Upload }, { id: "record", label: "Record audio", Icon: Mic }] as const)
        .map(({ id, label, Icon }) => <Button key={id} type="button" variant="customer-secondary" size="customer"
          aria-pressed={id === choice} disabled={busy} onClick={() => { setChoice(id); setError(""); }}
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
      {!recording && <p className="text-sm text-customer-muted">WAV, MP3, M4A or AAC · 3–30 seconds · 10 MiB max</p>}
    </div> : <div className="flex flex-wrap items-center gap-2">
      {recorder.status === "recording" || recorder.status === "paused" ? <>
        <output aria-label="Elapsed recording time" className="me-2 tabular-nums">{recordingTime(recorder.elapsed)}</output>
        <Button type="button" variant="customer-secondary" size="customer" onClick={recorder.togglePause}>
          {recorder.status === "paused" ? "Resume recording" : "Pause recording"}
        </Button>
        <Button type="button" variant="customer-primary" size="customer" onClick={recorder.stop}>Stop recording</Button>
      </> : <Button type="button" variant="customer-secondary" size="customer" disabled={busy} onClick={() => void recorder.start()}>
        {recorder.status === "requesting" ? "Requesting microphone…" : recorder.status === "stopping" ? "Finishing recording…" : recording ? "Record again" : "Start recording"}
      </Button>}
      {recorder.error && <p role="alert" className="basis-full text-sm text-customer-error">{recorder.error}</p>}
    </div>}
    {loading && <p role="status" className="text-sm text-customer-muted">Preparing audio…</p>}
    {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
    {recording && !capturing && <div className="space-y-4">
      <p className="truncate text-sm font-medium" title={recording.file.name}>{recording.file.name}</p>
      <SoundwavePlayback key={recording.url} src={recording.url} duration={recording.durationMs} peaks={recording.peaks} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="customer-primary" size="customer" disabled={pending}
          onClick={() => onConfirm(recording)}>Upload full recording</Button>
        <Button type="button" variant="customer-tertiary" size="customer" disabled={pending}
          onClick={() => { setRecording(undefined); setError(""); }}>Discard recording</Button>
      </div>
    </div>}
  </div>;
}
