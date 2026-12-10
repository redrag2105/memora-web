import type { z } from "zod";
import type { studioAssetSchema } from "./studio-retail.ts";

export type StudioModelAsset = z.infer<typeof studioAssetSchema>;

export function needsStudioAsset(asset: Partial<StudioModelAsset>, needsEngraving = false) {
  const state = asset.gemstoneAnchorMetadata?.state;
  return !asset.modelUrl || (state !== "ready" && state !== "empty") || (needsEngraving && asset.engravingAnchor === undefined);
}

export function studioModelResource(initial?: Partial<StudioModelAsset>, latest?: StudioModelAsset): StudioModelAsset | undefined {
  if (!initial?.modelUrl) return latest;
  const original = { ...initial, modelUrl: initial.modelUrl };
  if (!latest) return original;
  if (original.modelUrl !== latest.modelUrl || original.mappingVersion !== latest.mappingVersion) return latest;
  const engravingAnchor = latest.engravingAnchor === undefined ? original.engravingAnchor : latest.engravingAnchor;
  const metadata = latest.gemstoneAnchorMetadata;
  const keepsKnownSlots = metadata?.state === "partial" && original.gemstoneAnchorMetadata?.anchors.every(({ nodeName, slotNumber }) =>
    metadata.anchors.some((candidate) => candidate.slotNumber === slotNumber && candidate.nodeName === nodeName));
  const asset = metadata?.state === "ready" || metadata?.state === "empty" ||
    !original.gemstoneAnchorMetadata?.anchors.length || keepsKnownSlots ? latest : original;
  return engravingAnchor === undefined ? asset : { ...asset, engravingAnchor };
}
