import type { DesignPreviewDescriptor } from "./design-thumbnail";
import { designPreviewKey } from "./design-thumbnail";
import type { GemstoneAnchorMetadata, GemstonePreview } from "./gemstone-preview";
import { metalPreviewColor, inferMetalOption } from "./ring-model-options";
import type { StudioRing } from "./studio-retail";
import { publicRingAssetKey } from "./public-catalog.ts";
import type { FittedRingProjection } from "@/components/3d/ring-thumbnail-image";
import type { CustomPlacement } from "@/lib/design-geometry/custom-placement";

const rendererVersion = 2;

export type DesignThumbnailScene = {
  key: string;
  modelUrl: string;
  metalColor: string;
  gemstones: GemstonePreview[];
  anchors?: GemstoneAnchorMetadata;
  allowUnmappedStones?: boolean;
  azimuth?: number;
  fittedProjection?: FittedRingProjection;
  customPlacements?: readonly CustomPlacement[];
  privateAsset?: boolean;
};

export function designThumbnailScene(design: DesignPreviewDescriptor, catalog: StudioRing): DesignThumbnailScene | undefined {
  if ((design.templateCode && catalog.templateCode !== design.templateCode) || (design.templateId && catalog.templateId !== design.templateId) ||
      !catalog.modelUrl || !URL.canParse(catalog.modelUrl)) return;
  const model = new URL(catalog.modelUrl);
  if (model.origin !== "https://cdn.memora.style" || model.username || model.password || model.search || model.hash ||
      !publicRingAssetKey(model.pathname, catalog.templateId)) return;
  const material = catalog.variants.find(({ id }) => id === design.variantId)?.materialName;
  if (!material || (inferMetalOption(material) === "yellow-gold" && !/yellow|vàng|\bYG\d+K\b/i.test(material))) return;
  const metalColor = metalPreviewColor(material);
  const gemstones: GemstonePreview[] = [];
  for (const { certified, optionId, slotNumber } of design.stones) {
    const options = certified ? catalog.certifiedOptions : catalog.standardStones;
    const match = options?.find((option) => option.variantId === design.variantId && option.optionId === optionId && option.slotNumber === slotNumber);
    if (!match) return;
    const { shape, color, dimensionLengthMm, dimensionWidthMm } = match;
    gemstones.push({ slotNumber, name: match.name ?? "Gemstone", shape, color, dimensionLengthMm, dimensionWidthMm });
  }
  const anchors = catalog.gemstoneAnchorMetadata;
  return { modelUrl: catalog.modelUrl, metalColor, gemstones, anchors, key: JSON.stringify([
    rendererVersion, designPreviewKey({ ...design, templateId: catalog.templateId }), catalog.modelUrl, catalog.mappingVersion, anchors,
    metalColor, gemstones.map(({ slotNumber, shape, color, dimensionLengthMm, dimensionWidthMm }) =>
      [slotNumber, shape, color, dimensionLengthMm, dimensionWidthMm]),
  ]) };
}
