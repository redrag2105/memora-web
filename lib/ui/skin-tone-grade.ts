export const skinToneAnchors = [0, 17, 33, 50, 67, 83, 100] as const;
export type SkinToneView = "hand" | "female" | "male";

// Stops relative to the existing exposure. Each pose keeps its original lighting.
const grades = {
  hand: [[.72, -.01], [.47, -.004], [.22, 0], [0, 0], [-.38, -.011], [-.85, -.031], [-1.42, -.053]],
  female: [[.67, -.008], [.42, -.004], [.19, 0], [0, 0], [-.35, -.005], [-.77, -.019], [-1.29, -.035]],
  male: [[.69, -.007], [.44, -.003], [.21, 0], [0, 0], [-.36, -.006], [-.79, -.019], [-1.31, -.036]],
} as const;

const linear = Float32Array.from({ length: 256 }, (_, code) => {
  const value = code / 255;
  return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
});
const encodeScale = 4096;
const encodePadding = encodeScale / 2;
const encoded = Uint8ClampedArray.from({ length: encodeScale + 2 * encodePadding + 1 }, (_, code) => {
  // Pad both ends with black and white so the inner loop can read clamped sRGB directly.
  const value = Math.min(1, Math.max(0, (code - encodePadding) / encodeScale));
  return 255 * (value <= .0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055);
});
const lumaBins = 2047;
const pixelBits = 21;
const pixelMask = (1 << pixelBits) - 1;
const redWeight = .2126;
const greenWeight = .7152;
const blueWeight = .0722;

function smoothstep(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

export function prepareSkinPixels(source: Uint8ClampedArray, mask: Uint8ClampedArray) {
  const pixelCount = source.length / 4;
  const coverage = new Uint8Array(pixelCount);
  const samples = new Uint32Array(pixelCount);
  let count = 0;
  for (let offset = 0; offset < source.length; offset += 4) {
    const skin = mask[offset];
    const nails = mask[offset + 1];
    const lips = mask[offset + 2];
    const strength = Math.round(skin + .48 * nails + .42 * lips);
    if (!strength) continue;
    const pixel = offset / 4;
    coverage[pixel] = strength;
    const luminance = redWeight * linear[source[offset]] + greenWeight * linear[source[offset + 1]] + blueWeight * linear[source[offset + 2]];
    samples[count++] = pixel | (Math.round(luminance * lumaBins) << pixelBits);
  }
  return { coverage, samples: samples.slice(0, count) };
}

function toneParameters(view: SkinToneView, tone: number) {
  const upper = skinToneAnchors.findIndex((anchor, index) => index > 0 && tone <= anchor);
  const lower = upper - 1;
  const fraction = (tone - skinToneAnchors[lower]) / (skinToneAnchors[upper] - skinToneAnchors[lower]);
  const [startExposure, startWarmth] = grades[view][lower];
  const [endExposure, endWarmth] = grades[view][upper];
  return {
    gain: 2 ** (startExposure + (endExposure - startExposure) * fraction),
    warmth: startWarmth + (endWarmth - startWarmth) * fraction,
  };
}

/** Output starts as a copy of source. Only pixels covered by the authored regions are written. */
export function gradeSkinPixels(
  source: Uint8ClampedArray, output: Uint8ClampedArray, regions: ReturnType<typeof prepareSkinPixels>,
  view: SkinToneView, tone: number,
) {
  const value = Math.min(100, Math.max(0, Number.isFinite(tone) ? tone : 50));
  if (value === 50) {
    output.set(source);
    return;
  }
  const { gain, warmth } = toneParameters(view, value);
  const exposure = new Float32Array(lumaBins + 1);
  const chroma = new Float32Array(lumaBins + 1);
  const tint = new Float32Array(lumaBins + 1);
  for (let bin = 1; bin <= lumaBins; bin++) {
    const luminance = bin / lumaBins;
    const diffuse = luminance * gain / (1 + luminance * (gain - 1));
    // A soft shoulder preserves the shape of highlights and a small toe keeps contact shadows.
    const originalLight = .46 * smoothstep((luminance - .32) / .41) + .18 * (1 - smoothstep(luminance / .10));
    const adapted = diffuse + (luminance - diffuse) * originalLight;
    const colorScale = (adapted / luminance - 1) * (value > 50 ? .78 : .12);
    exposure[bin] = encodeScale * (adapted - luminance - colorScale * luminance);
    chroma[bin] = colorScale;
    tint[bin] = encodeScale * warmth * adapted * (1 - originalLight);
  }

  const { samples, coverage } = regions;
  const greenTint = (blueWeight - redWeight) / greenWeight;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const pixel = sample & pixelMask;
    const bin = sample >>> pixelBits;
    const weight = coverage[pixel] / 255;
    const offset = pixel * 4;
    const colorScale = encodeScale * (1 + chroma[bin] * weight);
    const shift = encodePadding + .5 + exposure[bin] * weight;
    const color = tint[bin] * weight;
    output[offset] = encoded[Math.trunc(linear[source[offset]] * colorScale + shift + color)];
    output[offset + 1] = encoded[Math.trunc(linear[source[offset + 1]] * colorScale + shift + color * greenTint)];
    output[offset + 2] = encoded[Math.trunc(linear[source[offset + 2]] * colorScale + shift - color)];
  }
}
