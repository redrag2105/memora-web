"use client";

import { useQuietStudio } from "@/components/shop/designer/studio/studio-sound";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useSoundwaveRecorder } from "@/components/orders/use-soundwave-recorder";
import { engravingViewBox, engravingWaveform, recordingEnvelope, type RecordingEnvelope, type SoundwaveStyle } from "@/lib/soundwave-audio";
import { maxSoundwaveBytes, soundwaveAccept, soundwaveDuration } from "@/lib/account-soundwave";

export type PreviewRecording = { blob: Blob; envelope: RecordingEnvelope };

export function DemoWaveform({ envelope, style = "CLASSIC" }: { envelope: RecordingEnvelope; style?: SoundwaveStyle }) {
  const { outline, baseline, stroke } = engravingWaveform(envelope, style);
  return <svg role="img" aria-label="Engraving preview of your recording" viewBox={engravingViewBox} fill="none" className="h-16 w-full max-w-64">
    <path d={baseline} stroke="currentColor" strokeWidth={1} />
    <path d={outline} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
  </svg>;
}

export function SignatureDemoAudio({ recording, onRecording, onBusy, studio = false }: {
  recording?: PreviewRecording; onRecording: (value: PreviewRecording | undefined) => void; onBusy: (busy: boolean) => void;
  studio?: boolean;
}) {
  useQuietStudio(studio);
  const consentId = useId();
  const [consented, setConsented] = useState(Boolean(recording));
  const canUseAudio = consented;
  const generation = useRef(0);
  const processingContext = useRef<AudioContext>(null);
  const draftFile = useRef<Blob>(undefined);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [playbackUrl, setPlaybackUrl] = useState("");
  useEffect(() => () => {
    generation.current++;
    draftFile.current = undefined;
    const context = processingContext.current;
    processingContext.current = null;
    if (context) void context.close().catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!recording) return;
    const url = URL.createObjectURL(recording.blob);
    setPlaybackUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recording]);

  async function prepare(blob: Blob) {
    if (!canUseAudio) return;
    const request = ++generation.current;
    draftFile.current = blob;
    onBusy(true);
    setError("");
    setProcessing(true);
    let context: AudioContext | undefined;
    try {
      if (!blob.size || blob.size > maxSoundwaveBytes) throw new Error("Choose an audio file up to 10 MB.");
      context = new AudioContext();
      processingContext.current = context;
      const bytes = await blob.arrayBuffer();
      if (request !== generation.current) return;
      const buffer = await context.decodeAudioData(bytes);
      if (request !== generation.current) return;
      if (!soundwaveDuration.safeParse(Math.round(buffer.duration * 1000)).success) throw new Error("Choose a recording between 3 and 30 seconds.");
      onRecording({ blob, envelope: recordingEnvelope(buffer) });
      draftFile.current = undefined;
    } catch (cause) {
      if (request === generation.current) {
        setError(cause instanceof DOMException || !(cause instanceof Error)
          ? "This recording could not be decoded. Try again or use a WAV or MP3 file." : cause.message);
      }
    } finally {
      if (context && processingContext.current === context) {
        processingContext.current = null;
        void context.close().catch(() => undefined);
      }
      if (request === generation.current) { setProcessing(false); onBusy(false); }
    }
  }

  const recorder = useSoundwaveRecorder((audio) => { void prepare(audio); });
  const capturing = recorder.status === "recording" || recorder.status === "paused";
  const busy = processing || recorder.status !== "idle";
  useEffect(() => { onBusy(busy); }, [busy, onBusy]);
  function startCapture() {
    if (canUseAudio) void recorder.start();
  }
  return <div className="grid min-w-0 gap-2" data-studio-audio={studio || undefined}>
    <p className="text-sm text-shop-muted">{studio
      ? "3–30 seconds · Up to 10 MB. The first 3 seconds are used for this local preview. Provide your official recording after the first deposit."
      : "3–30 seconds, up to 10 MB. Audio stays in this tab. The preview uses the first three seconds."}</p>
    <div className="flex min-h-11 items-center gap-3">
      <Checkbox id={consentId} appearance="atelier" checked={consented} disabled={busy} onCheckedChange={(checked) => {
        setConsented(checked === true);
        if (checked !== true) {
          draftFile.current = undefined;
          setError("");
          recorder.clearError();
          onRecording(undefined);
        }
      }} />
      <label htmlFor={consentId} className="cursor-pointer text-sm">I agree to use my audio for a waveform preview in this tab.</label>
    </div>
    <div data-studio-audio-controls={studio || undefined} className={studio ? "flex flex-wrap items-center gap-2" : "grid gap-2"}>
      <label data-studio-audio-upload={studio || undefined} className="grid gap-1 text-sm font-medium">
        {recording ? "Replace audio" : studio ? "Choose audio file" : "Upload audio"}
        <input type="file" accept={soundwaveAccept} disabled={busy || !canUseAudio}
          className={studio ? "sr-only" : "min-h-11 w-full min-w-0 rounded-md border border-ring-primary/20 bg-white px-2 py-2 text-xs file:mr-2 file:rounded file:border-0 file:bg-ring-primary/10 file:px-2 file:py-1"}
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
        </> : <Button type="button" variant="customer-secondary" size="customer" disabled={!canUseAudio || busy}
          onClick={startCapture}>{recorder.status === "requesting" ? "Requesting microphone…" : recorder.status === "stopping" ? "Finishing recording…" : "Record audio"}</Button>}
      </div>
    </div>
    {processing && <p role="status">Preparing your local waveform…</p>}
    {(error || recorder.error) && <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="alert" className="text-customer-error">{error || recorder.error}</p>
      {error && <Button type="button" variant="customer-tertiary" size="customer" disabled={processing} onClick={() => {
        if (draftFile.current) void prepare(draftFile.current);
      }}>Retry audio</Button>}
    </div>}
    {recording && <audio key={playbackUrl} controls src={playbackUrl || undefined} aria-label="Play your local recording" className="w-full min-w-0" />}
    {recording && <Button type="button" variant="customer-danger-link" size="customer" className="justify-self-start" disabled={busy}
      onClick={() => { draftFile.current = undefined; setError(""); recorder.clearError(); onRecording(undefined); }}>Remove recording</Button>}
  </div>;
}
