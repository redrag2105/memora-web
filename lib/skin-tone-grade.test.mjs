import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { gradeSkinPixels, prepareSkinPixels, skinToneAnchors } from "./ui/skin-tone-grade.ts";

const poses = {
  hand: { skin: [678, 573], protected: [[70, 550], [623, 97], [615, 355], [867, 475], [873, 755], [1250, 600]], nails: [670, 106] },
  female: { skin: [579, 436], protected: [[300, 560], [416, 164], [579, 290], [435, 920]], nails: [1006, 457], lips: [704, 591] },
  male: { skin: [603, 412], protected: [[1200, 300], [452, 159], [612, 296], [481, 899]], nails: [992, 470], lips: [736, 567] },
};
const width = 1536;
const height = 1024;
const offsetAt = ([x, y]) => (y * width + x) * 4;
const pixelAt = (data, point) => [...data.subarray(offsetAt(point), offsetAt(point) + 4)];
const luminanceAt = (data, point) => {
  const [red, green, blue] = pixelAt(data, point);
  return .2126 * red + .7152 * green + .0722 * blue;
};

for (const [view, points] of Object.entries(poses)) {
  test(`${view} mask is aligned and the seven grades retain the source and protected regions`, async () => {
    const dir = view === "hand" ? "on-hand" : "on-model";
    const load = (name) => sharp(fileURLToPath(new URL(`../public/image/${dir}/${name}`, import.meta.url)))
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const [source, mask] = await Promise.all([load(`${view}-master.webp`), load(`${view}-skin-regions.png`)]);
    assert.deepEqual([source.info.width, source.info.height], [width, height]);
    assert.deepEqual([mask.info.width, mask.info.height], [width, height]);
    assert.ok(pixelAt(mask.data, points.skin)[0] >= 240);
    assert.ok(pixelAt(mask.data, points.nails)[1] >= 220);
    if (points.lips) assert.ok(pixelAt(mask.data, points.lips)[2] >= 180);
    for (const point of points.protected) assert.deepEqual(pixelAt(mask.data, point), [0, 0, 0, 255], `Protected at ${point}`);
    const original = new Uint8ClampedArray(source.data);
    const output = original.slice();
    const regions = prepareSkinPixels(original, new Uint8ClampedArray(mask.data));
    const luminances = [];
    for (const anchor of skinToneAnchors) {
      gradeSkinPixels(original, output, regions, view, anchor);
      luminances.push(luminanceAt(output, points.skin));
      for (const point of points.protected) assert.deepEqual(pixelAt(output, point), pixelAt(original, point));
      if (anchor === 50) assert.equal(Buffer.compare(new Uint8Array(output.buffer), source.data), 0, "neutral pixels must match byte-for-byte");
    }
    assert.ok(luminances.every((value, index) => !index || value < luminances[index - 1]));
    assert.ok(luminances[0] - luminances.at(-1) >= 36);
    assert.ok(luminances.at(-1) > 80 && luminances[0] < 243);
    let newClips = 0;
    for (let i = 0; i < output.length; i += 4) {
      if (!regions.coverage[i / 4]) {
        assert.equal(output[i], original[i]);
        assert.equal(output[i + 1], original[i + 1]);
        assert.equal(output[i + 2], original[i + 2]);
      } else if (output[i] === 0 || output[i + 1] === 0 || output[i + 2] === 0) {
        newClips += Number(original[i] > 0 && original[i + 1] > 0 && original[i + 2] > 0);
      }
      assert.equal(output[i + 3], original[i + 3]);
    }
    assert.ok(newClips < regions.samples.length * .002, "deepest anchor has no material channel clipping");
  });
}

test("one-percent input steps interpolate smoothly and return the requested final value", () => {
  const source = Uint8ClampedArray.of(201, 142, 115, 255, 220, 175, 164, 255, 90, 66, 53, 255);
  const mask = Uint8ClampedArray.of(255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255);
  const regions = prepareSkinPixels(source, mask);
  for (const view of Object.keys(poses)) {
    const output = source.slice();
    for (let tone = 0; tone <= 100; tone++) {
      const previous = output.slice();
      gradeSkinPixels(source, output, regions, view, tone);
      if (tone > 0) assert.ok(output.every((value, channel) => Math.abs(value - previous[channel]) <= 2));
      if (tone === 50) assert.deepEqual(output, source);
    }
    const deepest = output.slice();
    gradeSkinPixels(source, output, regions, view, 109);
    assert.deepEqual(output, deepest);
    gradeSkinPixels(source, output, regions, view, NaN);
    assert.deepEqual(output, source);
    gradeSkinPixels(source, output, regions, view, 100);
    assert.deepEqual(output, deepest);
  }
});
