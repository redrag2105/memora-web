import { z } from "zod";
import { geometryRevisionSchema, sameGeometry, type GeometryRevision, type PlacementDimensions } from "./custom-placement.ts";

/** Parse evidence from the calibration adapter, whose authority is checked by the caller. */
export const physicalScaleSchema = z.strictObject({
  revision: geometryRevisionSchema,
  mmPerModelUnit: z.number().positive(),
  calibrationId: z.string().trim().min(1),
});
export type PhysicalScale = z.infer<typeof physicalScaleSchema>;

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
