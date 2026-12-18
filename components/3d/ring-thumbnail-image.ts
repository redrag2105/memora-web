export type FittedRingProjection = {
  viewpoint: readonly [number, number, number];
  span: number;
  fingerRadius: number;
  fingerOffsetY: number;
  lighting?: "portrait";
};

export function captureRingThumbnail(source: HTMLCanvasElement, onCapture: (blob: Blob | null) => void, preserveFraming = false) {
  if (preserveFraming) {
    source.toBlob(onCapture, "image/webp", 0.94);
    return;
  }
  const { width, height } = source;
  const frame = document.createElement("canvas");
  frame.width = width;
  frame.height = height;
  const context = frame.getContext("2d", { willReadFrequently: true });
  if (!context) { onCapture(null); return; }
  context.drawImage(source, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right <= left || bottom <= top) { onCapture(null); return; }
  const boundsWidth = right - left + 1;
  const boundsHeight = bottom - top + 1;
  const scale = 0.76 * Math.min(width / boundsWidth, height / boundsHeight);
  const fittedWidth = boundsWidth * scale;
  const fittedHeight = boundsHeight * scale;
  context.clearRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, left, top, boundsWidth, boundsHeight,
    (width - fittedWidth) / 2, (height - fittedHeight) / 2, fittedWidth, fittedHeight);
  frame.toBlob(onCapture, "image/webp", 0.86);
}
