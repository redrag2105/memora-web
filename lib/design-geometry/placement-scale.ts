import { z } from "zod";
import { geometryRevisionSchema, sameGeometry, type GeometryRevision, type PlacementDimensions, type StoneAppearance } from "./custom-placement.ts";

/** Parse evidence from the calibration adapter, whose authority is checked by the caller. */
export const physicalScaleSchema = z.strictObject({
  revision: geometryRevisionSchema,
  mmPerModelUnit: z.number().positive(),
  calibrationId: z.string().trim().min(1),
});
export type PhysicalScale = z.infer<typeof physicalScaleSchema>;
export type PreviewScale = { revision: GeometryRevision; mmPerModelUnit: number; source: "reference-diameter" | "selected-size-chart" };

export function estimatePreviewScale(revision: GeometryRevision, modelDiameter: number | undefined, selectedDiameterMm?: number): PreviewScale | undefined {
  if (!modelDiameter || !Number.isFinite(modelDiameter) || modelDiameter <= 0) return;
  return { revision, mmPerModelUnit: (selectedDiameterMm || 18) / modelDiameter,
    source: selectedDiameterMm ? "selected-size-chart" : "reference-diameter" };
}

/** The slider denotes diameter for round, short axis for oval and side for square. */
export function effectiveStoneDimensions(stone: StoneAppearance, verifiedMm?: number, estimatedMm?: number) {
  const { dimensions, requestedSizeMm } = stone;
  if (requestedSizeMm === undefined) return dimensionsInModelUnits(dimensions, verifiedMm);
  const scale = verifiedMm ?? (dimensions.unit === "normalized" ? estimatedMm : undefined);
  if (!scale) return;
  const width = requestedSizeMm / scale;
  return { width, length: width * dimensions.length / dimensions.width, depth: width * dimensions.depth / dimensions.width };
}

export function scaleForRevision(scale: PhysicalScale | undefined, revision: GeometryRevision) {
  const evidence = physicalScaleSchema.safeParse(scale).data;
  return evidence && sameGeometry(evidence.revision, revision) ? evidence : undefined;
}

export function dimensionsInModelUnits({ unit, width, length, depth }: PlacementDimensions, mmPerModelUnit?: number) {
  const scale = unit === "normalized" ? 1 : mmPerModelUnit;
  if (!scale || !Number.isFinite(scale) || scale <= 0) return;
  const result = { width: width / scale, length: length / scale, depth: depth / scale };
  return Object.values(result).every(Number.isFinite) ? result : undefined;
}

export function effectiveEngravingDimensions(engraving: { dimensions: PlacementDimensions; requestedWidthMm?: number },
  physicalScale?: PhysicalScale, previewScale?: PreviewScale) {
  const { dimensions, requestedWidthMm } = engraving;
  if (requestedWidthMm === undefined) return dimensionsInModelUnits(dimensions, physicalScale?.mmPerModelUnit);
  const scale = physicalScale?.mmPerModelUnit ?? previewScale?.mmPerModelUnit;
  if (!scale) return;
  const width = requestedWidthMm / scale;
  return { width, length: width * dimensions.length / dimensions.width, depth: width * dimensions.depth / dimensions.width };
}
