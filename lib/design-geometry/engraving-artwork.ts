const fontSize = 56;
const lineSpacing = 70;
const padding = 5;

export function engravingFont(font?: string) {
  return font === "sans" ? "Arial, sans-serif" : "Georgia, serif";
}

export function measureEngravingArtwork(text: string, font?: string) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  const fontSpec = `600 ${fontSize}px ${engravingFont(font)}`;
  const lines = text.normalize("NFC").split("\n");
  context.font = fontSpec;
  const metrics = lines.map((line) => context.measureText(line));
  const left = Math.max(0, ...metrics.map((metric) => metric.actualBoundingBoxLeft));
  const right = Math.max(1, ...metrics.map((metric) => Math.max(metric.width, metric.actualBoundingBoxRight)));
  const ascent = Math.max(1, ...metrics.map((metric) => metric.actualBoundingBoxAscent));
  const descent = Math.max(0, ...metrics.map((metric) => metric.actualBoundingBoxDescent));
  const lineAdvance = Math.max(lineSpacing, ascent + descent + padding);
  canvas.width = Math.ceil(left + right + padding * 2);
  canvas.height = Math.ceil(ascent + descent + padding * 2 + lineAdvance * (lines.length - 1));
  return { canvas, context, lines, fontSpec, x: left + padding, y: ascent + padding, lineAdvance };
}
