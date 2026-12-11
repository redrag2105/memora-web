import assert from "node:assert/strict";
import test from "node:test";
import { readPrivateRecording } from "./personalization-audio.ts";
import { encodeRecordingWav, engravingWaveform, identifyAudioContainer, limitSegmentStart, recordingEnvelope } from "./soundwave-audio.ts";

test("a private recording is bound to the verified source, order and signed lifetime", () => {
  const root = "https://storage.memora.style";
  const now = Date.UTC(2026, 11, 10, 3, 1);
  const signature = "f".repeat(64);
  const path = "/memora-personalization/personalization/soundwave/order/uploads/source/raw.wav";
  const url = `${root}${path}?X-Amz-Signature=${signature}&X-Amz-Date=20261210T030000Z&X-Amz-Expires=300`;
  const read = (rawAudioUrl, at = now) => readPrivateRecording({ statusCode: 200, data: { rawAudioUrl } }, "order", "source", root, at);
  assert.deepEqual(read(url), { url, expiresAt: Date.UTC(2026, 11, 10, 3, 5) });
  for (const bad of [url.replace(root, "https://other.test"), url.replace("/source/", "/different/"), url.replace("300", "360"), url + "#fragment"]) {
    assert.equal(read(bad), undefined);
  }
  assert.equal(read(url, now + 241_000), undefined);
});

test("browser recordings are real mono WAV, capped at 30 seconds and select exactly three seconds", async () => {
  const sampleRate = 8000;
  const input = Float32Array.from({ length: 31 * sampleRate }, () => 0.5);
  const file = encodeRecordingWav({ sampleRate, numberOfChannels: 1, length: input.length, getChannelData: () => input });
  const bytes = await file.arrayBuffer();
  const wav = new DataView(bytes);
  assert.equal(identifyAudioContainer(bytes), "audio/wav");
  assert.equal(identifyAudioContainer(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3]).buffer), null);
  assert.equal(wav.getUint16(22, true), 1);
  assert.equal(wav.getUint32(40, true), 30 * sampleRate * 2);
  assert.equal(wav.getInt16(44, true), 16384);
  assert.equal(limitSegmentStart(30_000, 30_000), 27_000);
  assert.equal(limitSegmentStart(20, 3000), 0);
  assert.equal(limitSegmentStart(-25, 6000), 0);
});

test("an ID3v2.4 footer does not make a decodable MP3 fail the container check", () => {
  const tagged = Uint8Array.of(
    0x49, 0x44, 0x33, 4, 0, 0x10, 0, 0, 0, 0, // ID3 header with footer flag
    0x33, 0x44, 0x49, 4, 0, 0x10, 0, 0, 0, 0, // footer
    0xff, 0xfb, 0x90, 0x64, 0, 0, 0, // MPEG Layer III frame header
  ).buffer;
  assert.equal(identifyAudioContainer(tagged), "audio/mpeg");
  assert.equal(identifyAudioContainer(Uint8Array.of(0xff, 0xf1, 0x50, 0x80, 0, 0, 0).buffer), "audio/aac");
  assert.equal(identifyAudioContainer(new TextEncoder().encode("OggS\0\x02").buffer), "audio/ogg");
});

test("the timeline and ring preview derive the three engraving styles from the same audio selection", () => {
  const sampleRate = 8000;
  const samples = Float32Array.from({ length: sampleRate * 6 }, (_, index) =>
    index < sampleRate * 3 ? 0.05 : (index > sampleRate * 4 && index < sampleRate * 5 ? 0.85 : 0.15));
  const audio = { duration: 6, length: samples.length, numberOfChannels: 1, getChannelData: () => samples };
  const envelope = recordingEnvelope(audio);
  const hairline = engravingWaveform(envelope, "HAIRLINE", 3000);
  const classic = engravingWaveform(envelope, "CLASSIC", 3000);
  const wave = engravingWaveform(envelope, "OSCILLOSCOPE", 3000);

  assert.equal((hairline.outline.match(/v/g) ?? []).length, 23);
  assert.equal(hairline.outline, classic.outline);
  assert.equal(hairline.baseline, undefined);
  assert.match(classic.baseline, /^M[\d.]+ 36H[\d.]+$/);
  assert(wave.outline.startsWith("M") && wave.outline.includes("L") && !wave.outline.includes("v"));
  assert.equal(wave.baseline, undefined);
  assert.notEqual(classic.outline, engravingWaveform(envelope, "CLASSIC").outline);
  assert.equal(engravingWaveform(envelope, "CLASSIC", 6500).outline, classic.outline);
  assert.equal((engravingWaveform(envelope, "CLASSIC", 0, 6000).outline.match(/v/g) ?? []).length, 46);
});
