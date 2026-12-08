"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Play, Square, Upload } from "lucide-react";
import { SOUNDWAVE_SEGMENT_MS, type SoundWaveSelection } from "@/lib/prototype/personalization-flow";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const audioButton = "inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border border-ring-accent/45 px-4 py-2.5 text-xs hover:bg-ring-accent/10 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring-primary";

function seconds(ms: number) {
  return (ms / 1000).toFixed(3).replace(/\.?0+$/, "") + " s";
}

export function SoundWaveSourceInput({ rings, onConfirm, upload }: {
  rings: { id: string; number: number }[];
  onConfirm: (selection: SoundWaveSelection, file: File) => void;
  upload?: { accept: string; maxDurationMs: number; validateFile: (file: File) => string | undefined; pending: boolean };
}) {
  const context = useRef<AudioContext | null>(null);
  const playback = useRef<AudioBufferSourceNode | null>(null);
  const request = useRef(0);
  const [audio, setAudio] = useState<{ file: File; buffer: AudioBuffer }>();
  const [starts, setStarts] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  function stopPlayback() {
    const node = playback.current;
    if (!node) return;
    playback.current = null;
    node.onended = null;
    node.stop();
    node.disconnect();
  }

  useEffect(() => () => {
    request.current++;
    stopPlayback();
    void context.current?.close();
    context.current = null;
  }, []);

  const openAudio = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const token = ++request.current;
    stopPlayback();
    setPlaying(undefined);
    setError(undefined);
    setAudio(undefined);
    setLoading(true);
    try {
      if (!file.size) throw new Error("Choose a non-empty audio file.");
      const invalid = upload?.validateFile(file);
      if (invalid) { setError(invalid); return; }
      if (!context.current) context.current = new AudioContext();
      const buffer = await context.current.decodeAudioData(await file.arrayBuffer());
      if (request.current !== token) return;
      if (buffer.duration * 1000 < SOUNDWAVE_SEGMENT_MS) {
        setError("Choose a recording that’s at least 3 seconds long.");
        return;
      }
      if (upload && buffer.duration * 1000 > upload.maxDurationMs) {
        setError("Choose audio that is 30 seconds or shorter.");
        return;
      }
      setStarts(Object.fromEntries(rings.map(({ id }) => [id, 0])));
      setAudio({ file, buffer });
    } catch (failure) {
      if (request.current === token) {
        setError(!file.size && failure instanceof Error ? failure.message : "This file couldn’t be read as audio. Try an MP3 or WAV.");
      }
    } finally {
      if (request.current === token) setLoading(false);
    }
  };

  const preview = async (id: string) => {
    const player = context.current;
    if (!player || !audio) return;
    stopPlayback();
    if (playing === id) {
      setPlaying(undefined);
      return;
    }
    const node = player.createBufferSource();
    node.buffer = audio.buffer;
    node.connect(player.destination);
    node.start(0, starts[id] / 1000, SOUNDWAVE_SEGMENT_MS / 1000);
    playback.current = node;
    setPlaying(id);
    node.onended = () => {
      if (playback.current !== node) return;
      node.disconnect();
      playback.current = null;
      setPlaying(undefined);
    };
    try {
      await player.resume();
    } catch {
      if (playback.current === node) {
        stopPlayback();
        setPlaying(undefined);
        setError("This recording couldn’t be played. Try another file.");
      }
    }
  };

  const durationMs = audio ? Math.floor(audio.buffer.duration * 1000) : 0;
  const lastStart = durationMs - SOUNDWAVE_SEGMENT_MS;
  const ringNames = rings.map(({ number }) => `ring ${number}`).join(" and ");
  return (
    <div className="mt-4 space-y-3">
      <label className={audioButton}>
        <Upload size={14} className="shrink-0" /> {audio ? "Choose another recording" : "Choose audio"}
        <input type="file" accept={upload?.accept ?? "audio/*"} className="sr-only" disabled={upload?.pending}
          aria-label={`Choose audio for ${ringNames}`} onChange={openAudio} />
      </label>
      {loading && <p role="status" className="text-xs text-shop-muted">Reading audio…</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {audio && (
        <>
          <p className="text-xs leading-relaxed text-shop-muted wrap-anywhere">{audio.file.name} · {seconds(durationMs)}</p>
          <p className="text-xs leading-relaxed text-shop-muted">{upload ? "Choose and preview a three-second segment." :
            "Choose one 3-second segment per ring. Only the selected times are saved in this browser preview."}</p>
          {rings.map(({ id, number }) => {
            const start = starts[id];
            return (
              <div key={id} className="space-y-2 rounded-xl bg-ring-background/85 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">Ring {number}</span>
                  <span className="tabular-nums text-shop-muted">{seconds(start)} – {seconds(start + SOUNDWAVE_SEGMENT_MS)}</span>
                </div>
                {lastStart > 0 && (
                  <input type="range" aria-label={`Segment start for ring ${number}`} aria-valuetext={seconds(start)}
                    className="w-full accent-ring-primary" min={0} max={lastStart} value={start} disabled={upload?.pending}
                    onChange={(event) => {
                      stopPlayback();
                      setPlaying(undefined);
                      const value = Number(event.currentTarget.value);
                      setStarts((current) => ({ ...current, [id]: value }));
                    }} />
                )}
                <button type="button" onClick={() => void preview(id)} className={audioButton} disabled={upload?.pending}>
                  {playing === id ? <Square size={12} /> : <Play size={12} />}
                  {playing === id ? "Stop preview" : `Preview ring ${number} segment`}
                </button>
              </div>
            );
          })}
          <button type="button" className={cn(tw.btnPrimary, "inline-flex max-w-full px-4 py-2.5")}
            disabled={upload?.pending}
            onClick={() => {
              if (upload) { stopPlayback(); setPlaying(undefined); }
              onConfirm({ durationMs, startMsByRing: starts }, audio.file);
            }}>
            {upload ? "Upload audio" : rings.length > 1 ? "Confirm segments" : "Confirm segment"}
          </button>
        </>
      )}
    </div>
  );
}
