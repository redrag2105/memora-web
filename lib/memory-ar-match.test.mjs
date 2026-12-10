import assert from "node:assert/strict";
import test from "node:test";
import openCv from "@techstark/opencv-js";
import { createMemoryArMatcher } from "./memory-ar-match.ts";

function grayscale(width, height, sample) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 4;
    data.fill(sample(x, y), offset, offset + 3);
    data[offset + 3] = 255;
  }
  return { width, height, data };
}

function waveform(seed) {
  return (x, y) => {
    if (x < 13 || x >= 275 || y < 10 || y >= 182) return 255;
    const column = Math.floor((x - 13) / 4);
    const random = Math.imul(column ^ seed, 0x45d9f3b) >>> 0;
    const height = 9 + (random >>> 17) % 74;
    const middle = 80 + (random >>> 10) % 33;
    return (x - 13) % 4 < 2 && Math.abs(y - middle) <= height ? 12 : 255;
  };
}

test("WebAR recognizes a translated SoundWave pattern and rejects a different pattern and flat frame", async () => {
  const cv = await openCv;
  const pattern = waveform(186);
  const otherPattern = waveform(1013);
  const matcher = createMemoryArMatcher(cv, grayscale(288, 192, pattern));
  try {
    const match = matcher.match(grayscale(480, 360, (x, y) => pattern(x - 72, y - 109)));
    assert.ok(match);
    assert.ok(Math.abs(match[0].x - 72 / 480) < 0.03);
    assert.ok(Math.abs(match[0].y - 109 / 360) < 0.03);
    assert.equal(matcher.match(grayscale(480, 360, (x, y) => otherPattern(x - 72, y - 109))), undefined);
    assert.equal(matcher.match(grayscale(480, 360, () => 128)), undefined);
  } finally {
    matcher.close();
  }
});

function syntheticRidges(seed, frame) {
  return (x, y) => {
    const u = (x - 144) / 126;
    const v = (y - 96) / 82;
    if (Math.abs(u) > 1 || Math.abs(v) > 1) return 255;
    if (frame === "CIRCLE" && Math.hypot(u, v) > 1) return 255;
    if (frame === "HEART" && (u * u + (v * 1.12) ** 2 - 0.86) ** 3 + u * u * (v * 1.12) ** 3 > 0) return 255;
    const offset = y + 25 * u * u + 7 * Math.sin(u * (4 + seed % 7) + y / 19);
    const ridge = Math.floor(offset / 7);
    const section = Math.floor((x + 3 * ridge) / 22);
    const word = Math.imul(seed + 721 * ridge + 3019 * section, 0x7feb352d) >>> 0;
    const phase = offset % 7;
    return phase > 1 && phase < 4 && (word >>> 30) !== 0 ? 14 : 255;
  };
}

test("the shared matcher recognizes synthetic ridges across Fingerprint frames and rejects different ridges", async (t) => {
  const cv = await openCv;
  for (const frame of ["NATURAL", "CIRCLE", "HEART", "SQUARE"]) await t.test(frame, () => {
    const pattern = syntheticRidges(99, frame);
    const different = syntheticRidges(102, frame);
    const matcher = createMemoryArMatcher(cv, grayscale(288, 192, pattern));
    try {
      const result = matcher.match(grayscale(480, 360, (x, y) => pattern(x - 64, y - 83)));
      assert.ok(result);
      assert.ok(Math.abs(result[0].x - 64 / 480) < 0.035);
      assert.equal(matcher.match(grayscale(480, 360, (x, y) => different(x - 64, y - 83))), undefined);
      assert.equal(matcher.match(grayscale(480, 360, (x, y) => waveform(186)(x - 64, y - 83))), undefined);
    } finally { matcher.close(); }
  });
});
