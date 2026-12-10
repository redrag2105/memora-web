import type { z } from "zod";
import type { studioAssetSchema } from "./studio-retail.ts";

export type StudioModelAsset = z.infer<typeof studioAssetSchema>;

export function needsStudioAsset(asset: Partial<StudioModelAsset>) {
  const state = asset.gemstoneAnchorMetadata?.state;
  return !asset.modelUrl || (state !== "ready" && state !== "empty");
}

export function studioModelResource(initial?: Partial<StudioModelAsset>, latest?: StudioModelAsset): StudioModelAsset | undefined {
  if (!initial?.modelUrl) return latest;
  const original = { ...initial, modelUrl: initial.modelUrl };
  if (!latest) return original;
  if (original.modelUrl !== latest.modelUrl || original.mappingVersion !== latest.mappingVersion) return latest;
  const metadata = latest.gemstoneAnchorMetadata;
  if (metadata?.state === "ready" || metadata?.state === "empty") return latest;
  if (!original.gemstoneAnchorMetadata?.anchors.length) return latest;
  if (metadata?.state === "partial" && original.gemstoneAnchorMetadata.anchors.every(({ nodeName, slotNumber }) =>
    metadata.anchors.some((candidate) => candidate.slotNumber === slotNumber && candidate.nodeName === nodeName))) return latest;
  return original;
}
