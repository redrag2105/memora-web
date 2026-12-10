import assert from "node:assert/strict";
import test from "node:test";
import { readPrivateRecording } from "./personalization-audio.ts";
import { encodeRecordingWav, identifyAudioContainer, limitSegmentStart } from "./soundwave-audio.ts";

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
