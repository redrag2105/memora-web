import { photoPlate, type FittedPhotoView, type PhotoPlate } from "./on-hand-calibration";

const linear = Float32Array.from({ length: 256 }, (_, code) => {
  const value = code / 255;
  return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
});
const encoded = Uint8ClampedArray.from({ length: 4097 }, (_, code) => {
  const value = code / 4096;
  return 255 * (value <= .0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055);
});

type Plate = { source: ImageData; mask: ImageData; skinPixels: Uint32Array; tone: PhotoPlate["tone"] };
const plates = new Map<FittedPhotoView, Promise<Plate>>();

async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function readPlate(view: FittedPhotoView): Promise<Plate> {
  const spec = photoPlate(view);
  const [photo, skinMask] = await Promise.all([decode(spec.source), decode(spec.skinMask)]);
  const canvas = document.createElement("canvas");
  const width = canvas.width = spec.tone && window.matchMedia("(max-width: 767px)").matches ? 768 : 1152;
  const height = canvas.height = width * spec.height / spec.width;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Hand photo compositing is unavailable");
  context.drawImage(photo, 0, 0, width, height);
  const source = context.getImageData(0, 0, width, height);
  context.clearRect(0, 0, width, height);
  context.drawImage(skinMask, 0, 0, width, height);
  const mask = context.getImageData(0, 0, width, height);
  const offsets = [];
  for (let offset = 0; offset < mask.data.length; offset += 4) {
    if (spec.tone && mask.data[offset + 3]) {
      // Preserve dark hair strands and neutral garment fibers along the traced boundaries.
      const warmth = source.data[offset] - source.data[offset + 2];
      mask.data[offset + 3] *= Math.max(0, Math.min(1, (warmth - 7) / 23, (source.data[offset] - 48) / 56));
    }
    if (mask.data[offset + 3]) offsets.push(offset);
  }
  return { source, mask, skinPixels: Uint32Array.from(offsets), tone: spec.tone };
}

export function loadOnHandPlate(view: FittedPhotoView = "hand") {
  const cached = plates.get(view);
  if (cached) return cached;
  const plate = readPlate(view).catch((error: unknown) => { plates.delete(view); throw error; });
  plates.set(view, plate);
  return plate;
}

export function paintSkinTone(context: CanvasRenderingContext2D, plate: Plate, output: ImageData, tone: number) {
  const { source, mask, skinPixels } = plate;
  if (tone === 50) {
    context.putImageData(source, 0, 0);
    return;
  }
  const influence = Math.abs(tone - 50) / 50;
  const gains = tone > 50 ? plate.tone?.deep ?? [.28, .235, .21] : plate.tone?.light ?? [1.19, 1.34, 1.48];
  // Apply exposure in linear light. Compress the light end gently so pores and highlights survive.
  const deltas = gains.map((gain) => Float32Array.from(linear, (light) => (
    (gain < 1 ? light * gain : (light * gain) / (1 + light * (gain - 1))) - light
  ) * influence));
  const solid = deltas.map((delta) => Uint8ClampedArray.from(linear, (light, value) => encoded[Math.round(4096 * (light + delta[value]))]));
  for (const offset of skinPixels) {
    const coverage = mask.data[offset + 3];
    if (coverage === 255) {
      output.data[offset] = solid[0][source.data[offset]];
      output.data[offset + 1] = solid[1][source.data[offset + 1]];
      output.data[offset + 2] = solid[2][source.data[offset + 2]];
      continue;
    }
    const alpha = coverage / 255;
    for (let channel = 0; channel < 3; channel++) {
      const value = source.data[offset + channel];
      output.data[offset + channel] = encoded[Math.round(4096 * (linear[value] + deltas[channel][value] * alpha))];
    }
  }
  context.putImageData(output, 0, 0);
}
