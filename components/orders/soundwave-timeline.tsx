"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioPeaks, limitSegmentStart } from "@/lib/soundwave-audio";
import { SOUNDWAVE_SEGMENT_MS } from "@/lib/soundwave-selection";

export function recordingTime(milliseconds: number) {
  const total = Math.round(Math.max(0, milliseconds) / 10);
  return `${Math.floor(total / 6000)}:${((total % 6000) / 100).toFixed(2).padStart(5, "0")}`;
}

export async function decodeRecording(data: ArrayBuffer) {
  const decoder = new AudioContext();
  try { return await decoder.decodeAudioData(data); }
  finally { void decoder.close().catch(() => undefined); }
}

export function SoundwaveTimeline({ audio, durationMs, startMs, onChange, onDragging, disabled, fullRecording = false, studio = false, label = "Recording timeline" }: {
  audio?: AudioBuffer; durationMs: number; startMs: number; onChange?: (value: number) => void; disabled?: boolean; label?: string;
  onDragging?: (value: boolean) => void; fullRecording?: boolean;
  studio?: boolean;
}) {
  const peaks = useMemo(() => audio && audioPeaks(audio), [audio]);
  const length = fullRecording ? durationMs : SOUNDWAVE_SEGMENT_MS;
  const context = useRef<AudioContext>(null);
  const player = useRef<AudioBufferSourceNode>(null);
  const playhead = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const playback = useRef<{ segment: number; offset: number; started?: number }>(null);
  const slider = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; offset: number }>(null);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [error, setError] = useState(false);

  function stop() {
    const node = player.current;
    player.current = null;
    if (node) {
      node.onended = null;
      try { node.stop(); } catch { /* Playback may still be waiting for AudioContext.resume. */ }
      node.disconnect();
    }
    cancelAnimationFrame(frame.current);
  }
  useEffect(() => () => { stop(); void context.current?.close().catch(() => undefined); context.current = null; }, []);

  function change(value: number) {
    playback.current = null;
    stop();
    setPlaying(false);
    onChange?.(limitSegmentStart(value, durationMs));
  }

  async function play() {
    if (!audio || disabled) return;
    if (player.current) {
      const previous = playback.current;
      if (previous?.started !== undefined && context.current) {
        const offset = previous.offset + (context.current.currentTime - previous.started) * 1000;
        playback.current = loop ? { segment: previous.segment, offset: offset % length } : offset < length ? { segment: previous.segment, offset } : null;
      }
      stop();
      setPlaying(false);
      return;
    }
    setError(false);
    try {
      const output = context.current ??= new AudioContext();
      const node = output.createBufferSource();
      node.buffer = audio;
      node.connect(output.destination);
      player.current = node;
      await output.resume();
      if (player.current !== node) return;
      const started = output.currentTime;
      const offset = playback.current?.segment === startMs ? playback.current.offset : 0;
      playback.current = { segment: startMs, offset, started };
      if (loop) {
        node.loop = true;
        node.loopStart = startMs / 1000;
        node.loopEnd = (startMs + length) / 1000;
        node.start(0, (startMs + offset) / 1000);
      } else node.start(0, (startMs + offset) / 1000, (length - offset) / 1000);
      setPlaying(true);
      function draw() {
        const elapsed = offset + (output.currentTime - started) * 1000;
        const position = startMs + (loop ? elapsed % length : Math.min(length, elapsed));
        if (playhead.current) playhead.current.style.left = `${position / durationMs * 100}%`;
        frame.current = requestAnimationFrame(draw);
      }
      draw();
      node.onended = () => { player.current = null; playback.current = null; node.disconnect(); cancelAnimationFrame(frame.current); setPlaying(false); };
    } catch { playback.current = null; stop(); setPlaying(false); setError(true); }
  }

  const selectable = Boolean(onChange && durationMs > SOUNDWAVE_SEGMENT_MS);
  const end = startMs + SOUNDWAVE_SEGMENT_MS;
  const selectionPosition = { left: `${startMs / durationMs * 100}%`, width: `${SOUNDWAVE_SEGMENT_MS / durationMs * 100}%` };
  return <div className="min-w-0 space-y-2.5" aria-label={label}>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
      <span className="font-medium">{fullRecording ? "Full recording" : studio ? "Three-second cut" : "Selected three seconds"}</span>
      <output className="text-customer-muted tabular-nums">{fullRecording ? recordingTime(durationMs) : `${recordingTime(startMs)} – ${recordingTime(end)}`}</output>
    </div>
    <div data-recording-waveform="" className={`relative touch-pan-y overflow-hidden select-none focus-within:outline-2 focus-within:outline-offset-2 ${studio
      ? "h-28 border-y border-ring-primary/20 bg-[#efebe3] focus-within:outline-ring-primary" : "h-24 rounded-md border border-customer-border/55 bg-ring-background-warm/80"} ${selectable && !disabled ? "cursor-pointer" : "cursor-default"}`}
      onPointerDown={(event) => {
        if (!selectable || disabled || event.button !== 0) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const ms = (event.clientX - bounds.left) / bounds.width * durationMs;
        const offset = ms >= startMs && ms <= end ? ms - startMs : SOUNDWAVE_SEGMENT_MS / 2;
        drag.current = { id: event.pointerId, offset };
        onDragging?.(true);
        event.currentTarget.setPointerCapture(event.pointerId);
        slider.current?.focus({ preventScroll: true });
        change(ms - offset);
      }}
      onPointerMove={(event) => {
        if (drag.current?.id !== event.pointerId || disabled) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        change((event.clientX - bounds.left) / bounds.width * durationMs - drag.current.offset);
      }}
      onLostPointerCapture={() => { drag.current = null; onDragging?.(false); }}>
      {studio && <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-ring-primary/20" />}
      {!fullRecording && <span aria-hidden data-wave-selection="" className={`pointer-events-none absolute inset-y-0 border-x ${studio ? "border-ring-primary/80 bg-[#ded5c3]" : "border-ring-accent bg-ring-accent/25"}`}
        style={selectionPosition}>{studio && <><i className="absolute top-0 left-0 h-2 w-1.5 bg-ring-primary" /><i className="absolute top-0 right-0 h-2 w-1.5 bg-ring-primary" /></>}</span>}
      {peaks && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center gap-px py-3 px-px">
        {peaks.map((peak, index) => <span key={index} className={`min-w-0 flex-1 rounded-full ${studio
          ? (index + .5) / peaks.length * durationMs >= startMs && (index + .5) / peaks.length * durationMs <= end ? "bg-ring-primary" : "bg-[#88908b]"
          : "bg-ring-primary/65"}`}
          style={{ height: `${Math.max(2, peak * 100)}%` }} />)}
      </span>}
      {playing && <span ref={playhead} aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-customer-ink" />}
      {selectable && <input ref={slider} type="range" min={0} max={durationMs - SOUNDWAVE_SEGMENT_MS} step={1} value={startMs}
        aria-label={`${label} segment start`} aria-valuetext={`${recordingTime(startMs)} to ${recordingTime(end)}`}
        className="sr-only" disabled={disabled} onChange={(event) => change(event.currentTarget.valueAsNumber)} />}
    </div>
    <div className="flex justify-between text-xs text-customer-muted tabular-nums"><span>0:00</span><span>{recordingTime(durationMs)}</span></div>
    {audio && <div className="flex flex-wrap gap-2"><Button type="button" variant="customer-secondary" size="customer" disabled={disabled} onClick={() => void play()}
      className={studio ? "rounded-full" : undefined}>
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}{playing ? "Pause playback" : fullRecording ? "Play recording" : "Play selection"}
    </Button>{studio && <Button type="button" size="customer" variant="customer-secondary" disabled={disabled} aria-pressed={loop}
      className="rounded-full border-transparent bg-transparent aria-pressed:border-ring-primary/40 aria-pressed:bg-ring-background-warm"
      onClick={() => { stop(); playback.current = null; setPlaying(false); setLoop((value) => !value); }}><Repeat2 aria-hidden /> Loop</Button>}</div>}
    {error && <p role="alert" className="text-sm text-customer-error">The selected audio could not be played. Try playback again.</p>}
  </div>;
}
