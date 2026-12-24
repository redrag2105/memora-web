import { SOUNDWAVE_SEGMENT_MS } from "./soundwave-selection.ts";

export function limitSegmentStart(value: number, durationMs: number) {
  return Math.min(Math.max(0, Math.round(value)), Math.max(0, durationMs - SOUNDWAVE_SEGMENT_MS));
}

export function audioPeaks(buffer: Pick<AudioBuffer, "length" | "numberOfChannels" | "getChannelData">, columns = 84) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return Array.from({ length: columns }, (_, column) => {
    const first = Math.floor(column * buffer.length / columns);
    const end = Math.floor((column + 1) * buffer.length / columns);
    let peak = 0;
    for (const channel of channels) for (let sample = first; sample < end; sample++) peak = Math.max(peak, Math.abs(channel[sample]));
    return peak;
  });
}

export type SoundwaveStyle = "CLASSIC" | "HAIRLINE" | "OSCILLOSCOPE";
export const localWaveformArtwork = "local-waveform";
export function soundwavePreviewStyle(code?: string): SoundwaveStyle {
  return code === "HAIRLINE" || code === "OSCILLOSCOPE" ? code : "CLASSIC";
}
const engravingColumns = 23;
export const engravingViewBox = "0 0 320 72";

export function recordingEnvelope(audio: Pick<AudioBuffer, "length" | "numberOfChannels" | "getChannelData" | "duration">) {
  return { durationMs: audio.duration * 1000, peaks: audioPeaks(audio, Math.max(1, Math.ceil(audio.duration * 80))) };
}

export type RecordingEnvelope = ReturnType<typeof recordingEnvelope>;

export function engravingWaveform(envelope: RecordingEnvelope, style: SoundwaveStyle, startMs = 0, durationMs = SOUNDWAVE_SEGMENT_MS) {
  const { peaks, durationMs: recordingMs } = envelope;
  const length = Math.min(durationMs, recordingMs);
  const start = Math.max(0, Math.min(startMs, recordingMs - length));
  const columns = Math.max(2, Math.round(engravingColumns * length / SOUNDWAVE_SEGMENT_MS));
  const bucketsPerMs = peaks.length / recordingMs;
  const samples = Array.from({ length: columns }, (_, column) => {
    const first = Math.floor((start + length * column / columns) * bucketsPerMs);
    const end = Math.min(peaks.length, Math.ceil((start + length * (column + 1) / columns) * bucketsPerMs));
    let peak = 0;
    for (let index = first; index < end; index++) peak = Math.max(peak, peaks[index]);
    return peak;
  });
  const max = Math.max(0.08, ...samples);
  const spacing = 312 / columns;
  const bars = samples.map((peak, index) => ({
    x: Math.round((4 + (index + 0.5) * spacing) * 10) / 10,
    half: Math.round(4 + 25 * Math.sqrt(peak / max)),
  }));
  const center = 36;
  const wave = style === "OSCILLOSCOPE";
  return {
    outline: wave
      ? bars.map(({ x, half }, index) => `${index ? "L" : "M"}${x} ${center + (index % 2 ? half : -half)}`).join(" ")
      : bars.map(({ x, half }) => `M${x} ${center - half}v${half * 2}`).join(" "),
    baseline: style === "CLASSIC" ? `M${bars[0].x} ${center}H${bars.at(-1)!.x}` : undefined,
    stroke: Math.min(style === "HAIRLINE" ? 4.3 : 5.2, spacing * (wave ? 0.47 : 0.37)),
  };
}

export function identifyAudioContainer(bytes: ArrayBuffer) {
  const data = new Uint8Array(bytes);
  const has = (start: number, tag: string) => [...tag].every((letter, index) => data[start + index] === letter.charCodeAt(0));
  if (has(0, "RIFF") && has(8, "WAVE")) return "audio/wav";
  if (has(0, "OggS")) return "audio/ogg";
  if (has(4, "ftyp")) return "audio/mp4";
  // The Gateway accepts an ID3 header. The browser decoder verifies the audio,
  // so optional tag footers or padding need not end on the very first frame.
  if (data.length >= 10 && has(0, "ID3")) return "audio/mpeg";
  if (data.length >= 7 && data[0] === 0xff && (data[1] & 0xe0) === 0xe0) {
    if ((data[1] & 0xf6) === 0xf0) return "audio/aac"; // ADTS, layer 0.
    if ((data[1] & 6) !== 0 && (data[1] & 0x18) !== 0x08) return "audio/mpeg";
  }
  return null;
}

export function encodeRecordingWav(buffer: AudioBuffer) {
  const sampleRate = buffer.sampleRate;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const frames = Math.min(buffer.length, sampleRate * 30);
  const size = frames * 2;
  const data = new DataView(new ArrayBuffer(44 + size));
  const ascii = (offset: number, value: string) => [...value].forEach((letter, index) => data.setUint8(offset + index, letter.charCodeAt(0)));
  ascii(0, "RIFF");
  data.setUint32(4, 36 + size, true);
  ascii(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, sampleRate, true);
  data.setUint32(28, sampleRate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  ascii(36, "data");
  data.setUint32(40, size, true);
  for (let frame = 0; frame < frames; frame++) {
    const sample = channels.reduce((sum, channel) => sum + channel[frame], 0) / channels.length;
    data.setInt16(44 + frame * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
  }
  return new File([data.buffer], "Recording.wav", { type: "audio/wav" });
}
