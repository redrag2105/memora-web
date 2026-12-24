import type { DesignPreviewDescriptor } from "./design-thumbnail.ts";

const publishedRenders = new Set(["BAR_001_SW", "BYPASS_001_SW", "SIGNET_001_FP", "SIGNET_002_FP", "SIGNET_003_FP"]);
const metalNames = [
  ["pt950", /\b(?:platinum|bach kim)\b/],
  ["rg18k", /\b(?:rose gold|vang hong)\b.*\b18\s*k\b/],
  ["yg18k", /\b(?:yellow gold|vang vang)\b.*\b18\s*k\b/],
  ["wg14k", /\b(?:white gold|vang trang)\b.*\b14\s*k\b/],
  ["wg18k", /\b(?:white gold|vang trang)\b.*\b18\s*k\b/],
] as const;

export function publishedRingRenderPath(code: string | undefined, materialName?: string) {
  const templateCode = code?.toUpperCase();
  if (!templateCode || !publishedRenders.has(templateCode)) return;
  const path = `/image/order-rings/${templateCode.toLowerCase()}`;
  if (materialName === undefined) return `${path}.webp`;
  const name = materialName.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const metal = /\b(wg14k|wg18k|yg18k|rg18k|pt950)\b/.exec(name)?.[1]
    ?? metalNames.find(([, label]) => label.test(name))?.[0];
  if (metal) return `${path}-${metal}.webp`;
}

export function orderRingThumbnailPath(design: DesignPreviewDescriptor, materialName: string | undefined) {
  if (design.stones.length || !materialName) return;
  return publishedRingRenderPath(design.templateCode, materialName);
}
