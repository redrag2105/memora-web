"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSoundwaveRecorder } from "@/components/orders/use-soundwave-recorder";
import { engravingViewBox, engravingWaveform, recordingEnvelope, type RecordingEnvelope } from "@/lib/soundwave-audio";

type Recording = { blob: Blob; envelope: RecordingEnvelope };

export function DemoWaveform({ envelope }: { envelope: RecordingEnvelope }) {
  const { outline, baseline, stroke } = engravingWaveform(envelope, "CLASSIC");
  return <svg role="img" aria-label="Engraving preview of your recording" viewBox={engravingViewBox} className="h-16 w-full max-w-64">
    <path d={baseline} stroke="currentColor" strokeWidth={1} />
    <path d={outline} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
  </svg>;
}

export function SignatureDemoAudio({ recording, onRecording, onBusy }: {
  recording?: Recording; onRecording: (value: Recording | undefined) => void; onBusy: (busy: boolean) => void;
}) {
  const generation = useRef(0);
  const draftFile = useRef<Blob>(undefined);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [playbackUrl, setPlaybackUrl] = useState("");
  useEffect(() => () => { generation.current++; draftFile.current = undefined; }, []);
  useEffect(() => {
    if (!recording) return;
    const url = URL.createObjectURL(recording.blob);
    setPlaybackUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recording]);

  async function prepare(blob: Blob) {
    const request = ++generation.current;
    draftFile.current = blob;
    onRecording(undefined);
    onBusy(true);
    setError("");
    setProcessing(true);
    let context: AudioContext | undefined;
    try {
      if (!blob.size || blob.size > 10 * 1024 * 1024) throw new Error("Choose an audio file up to 10 MB.");
      context = new AudioContext();
      const buffer = await context.decodeAudioData(await blob.arrayBuffer());
      if (request !== generation.current) return;
      if (buffer.duration < 3 || buffer.duration > 30.05) throw new Error("Choose a recording between 3 and 30 seconds.");
      onRecording({ blob, envelope: recordingEnvelope(buffer) });
      draftFile.current = undefined;
    } catch (cause) {
      if (request === generation.current) {
        setError(cause instanceof DOMException || !(cause instanceof Error)
          ? "This recording could not be decoded. Try again or use a WAV or MP3 file." : cause.message);
      }
    } finally {
      if (context) void context.close().catch(() => undefined);
      if (request === generation.current) { setProcessing(false); onBusy(false); }
    }
  }

  const recorder = useSoundwaveRecorder((audio) => { void prepare(audio); });
  const capturing = recorder.status === "recording" || recorder.status === "paused";
  const busy = processing || recorder.status !== "idle";
  useEffect(() => { onBusy(busy); }, [busy, onBusy]);
  function startCapture() {
    onRecording(undefined);
    void recorder.start();
  }
  return <div className="grid min-w-0 gap-2">
    <p className="text-sm text-shop-muted">3–30 seconds, up to 10 MB. Audio stays in this tab. The demo previews the first three seconds.</p>
    <label className="grid gap-1 text-sm font-medium">
      Upload audio
      <input type="file" accept="audio/*,.wav,.mp3,.m4a,.webm" disabled={recorder.status !== "idle"} className="min-h-11 w-full min-w-0 rounded-md border border-ring-primary/20 bg-white px-2 py-2 text-xs file:mr-2 file:rounded file:border-0 file:bg-ring-primary/10 file:px-2 file:py-1"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) { recorder.clearError(); void prepare(file); }
        }} />
    </label>
    <div className="flex flex-wrap items-center gap-2">
      {capturing ? <>
        <Button type="button" variant="customer-secondary" size="customer" onClick={recorder.togglePause}>{recorder.status === "paused" ? "Resume recording" : "Pause recording"}</Button>
        <Button type="button" variant="customer-secondary" size="customer" onClick={recorder.stop}>Stop recording</Button>
        <span aria-label="Seconds recorded">{Math.floor(recorder.elapsed / 1000)} s</span>
      </> : <Button type="button" variant="customer-secondary" size="customer" disabled={recorder.status !== "idle" || processing}
        onClick={startCapture}>{recorder.status === "requesting" ? "Requesting microphone…" : recorder.status === "stopping" ? "Finishing recording…" : "Record audio"}</Button>}
    </div>
    {processing && <p role="status">Preparing your local waveform…</p>}
    {(error || recorder.error) && <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="alert" className="text-customer-error">{error || recorder.error}</p>
      {error && <Button type="button" variant="customer-tertiary" size="customer" disabled={processing} onClick={() => {
        if (draftFile.current) void prepare(draftFile.current);
      }}>Retry audio</Button>}
    </div>}
    {recording && <audio key={playbackUrl} controls src={playbackUrl || undefined} aria-label="Play your local recording" className="w-full min-w-0" />}
  </div>;
}
