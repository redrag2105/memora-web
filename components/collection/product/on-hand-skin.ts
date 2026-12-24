import { gradeSkinPixels, prepareSkinPixels } from "@/lib/ui/skin-tone-grade";
import { photoPlate, type FittedPhotoView } from "./on-hand-calibration";

type Plate = { source: ImageData; regions: ReturnType<typeof prepareSkinPixels>; view: FittedPhotoView };
type DecodedPlate = [HTMLImageElement, HTMLImageElement];
// Keep image decodes for recent views. Working canvas data is owned by PhotoScene.
const decoded = new Map<FittedPhotoView, Promise<DecodedPlate>>();
const studioMattes = new Map<FittedPhotoView, Promise<HTMLImageElement>>();

async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export function preloadOnHandPlate(view: FittedPhotoView) {
  const cached = decoded.get(view);
  if (cached) {
    decoded.delete(view);
    decoded.set(view, cached);
    return cached;
  }
  const spec = photoPlate(view);
  const request = Promise.all([decode(spec.source), decode(spec.skinMask)]).catch((error: unknown) => {
    if (decoded.get(view) === request) decoded.delete(view);
    throw error;
  });
  decoded.set(view, request);
  const oldest = decoded.keys().next().value;
  if (decoded.size > 2 && oldest) decoded.delete(oldest);
  return request;
}

function preloadStudioMatte(view: FittedPhotoView) {
  const cached = studioMattes.get(view);
  if (cached) return cached;
  const request = decode(photoPlate(view).studioMatte).catch((error: unknown) => {
    studioMattes.delete(view);
    throw error;
  });
  studioMattes.set(view, request);
  return request;
}

export function warmFittingPlate(mode: "3d" | "hand" | "model") {
  if (mode === "3d") return;
  const view = mode === "hand" ? "hand" : "female";
  void Promise.all([preloadOnHandPlate(view), preloadStudioMatte(view)]).catch(() => undefined);
}

export async function loadOnHandPlate(view: FittedPhotoView, highQuality: boolean, signal: AbortSignal, studio: boolean): Promise<Plate> {
  const spec = photoPlate(view);
  const [[photo, skinMask], matte] = await Promise.all([preloadOnHandPlate(view), studio ? preloadStudioMatte(view) : undefined]);
  signal.throwIfAborted();
  if ([photo, skinMask, matte].some((asset) => asset && (asset.naturalWidth !== spec.width || asset.naturalHeight !== spec.height))) {
    throw new Error("Photo and masks must use the same master dimensions");
  }
  const canvas = document.createElement("canvas");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;
  const width = canvas.width = highQuality ? spec.width : isMobile ? 768 : 1152;
  const height = canvas.height = width * spec.height / spec.width;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Photo compositing is unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, 0, 0, width, height);
  const source = context.getImageData(0, 0, width, height);
  context.drawImage(skinMask, 0, 0, width, height);
  const regions = prepareSkinPixels(source.data, context.getImageData(0, 0, width, height).data);
  if (matte) {
    // Keep the original RGB and ring landmarks; only replace backdrop opacity.
    context.clearRect(0, 0, width, height);
    context.drawImage(matte, 0, 0, width, height);
    const alpha = context.getImageData(0, 0, width, height).data;
    for (let offset = 3; offset < alpha.length; offset += 4) source.data[offset] = alpha[offset];
  }
  return { source, regions, view };
}

export function paintSkinTone(context: CanvasRenderingContext2D, plate: Plate, output: ImageData, tone: number) {
  if (tone === 50) {
    context.putImageData(plate.source, 0, 0);
    return;
  }
  gradeSkinPixels(plate.source.data, output.data, plate.regions, plate.view, tone);
  context.putImageData(output, 0, 0);
}
