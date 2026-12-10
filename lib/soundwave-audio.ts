import { SOUNDWAVE_SEGMENT_MS } from "./soundwave-selection.ts";

export function limitSegmentStart(value: number, durationMs: number) {
  return Math.min(Math.max(0, Math.round(value)), Math.max(0, durationMs - SOUNDWAVE_SEGMENT_MS));
}

export function audioPeaks(buffer: AudioBuffer, columns = 84) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return Array.from({ length: columns }, (_, column) => {
    const first = Math.floor(column * buffer.length / columns);
    const end = Math.floor((column + 1) * buffer.length / columns);
    let peak = 0;
    for (const channel of channels) for (let sample = first; sample < end; sample++) peak = Math.max(peak, Math.abs(channel[sample]));
    return peak;
  });
}

export function identifyAudioContainer(bytes: ArrayBuffer) {
  const data = new Uint8Array(bytes);
  const has = (start: number, tag: string) => [...tag].every((letter, index) => data[start + index] === letter.charCodeAt(0));
  if ((has(0, "RIFF") || has(0, "RF64")) && has(8, "WAVE")) return "audio/wav";
  if (has(4, "ftyp")) return "audio/mp4";
  const start = data.length >= 10 && has(0, "ID3") ? 10 + (((data[6] * 128 + data[7]) * 128 + data[8]) * 128 + data[9]) : 0;
  if (has(start, "ADIF")) return "audio/aac";
  if (data.length >= start + 7 && data[start] === 0xff && (data[start + 1] & 0xe0) === 0xe0) {
    return (data[start + 1] & 6) === 0 ? "audio/aac" : "audio/mpeg";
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
