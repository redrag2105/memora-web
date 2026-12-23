import { z } from "zod";

const coordinate = z.number().min(-4).max(4);
export const vectorSchema = z.tuple([coordinate, coordinate, coordinate]);
const unitVector = vectorSchema.refine((values) => Math.abs(Math.hypot(...values) - 1) < .001);
const quaternion = z.tuple([coordinate, coordinate, coordinate, coordinate])
  .refine((values) => Math.abs(Math.hypot(...values) - 1) < .001);
export const geometryRevisionSchema = z.strictObject({
  designId: z.string().min(1).max(120), revisionId: z.string().min(1).max(120), assetId: z.string().min(1).max(160),
});
export const placementDimensionsSchema = z.strictObject({
  unit: z.enum(["normalized", "mm"]),
  width: z.number().positive().max(50),
  length: z.number().positive().max(50),
  depth: z.number().positive().max(50),
});
export const stoneAppearanceSchema = z.strictObject({
  label: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  cut: z.enum(["round", "oval", "square"]),
  dimensions: placementDimensionsSchema,
  requestedSizeMm: z.number().positive().max(50).optional(),
  provenance: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("fixture"), id: z.string().min(1).max(120).optional(), version: z.string().min(1).max(120).optional() }),
    z.strictObject({ kind: z.literal("preference") }),
    z.strictObject({ kind: z.literal("verified-catalog-reference"), reference: z.string().min(1).max(120) }),
  ]),
});
export const warningSchema = z.enum(["UNCERTAIN_SCALE", "UNCERTAIN_FIT", "CURVED_SURFACE", "THIN_ESTIMATED_WALL", "LIMITED_FOOTPRINT"]);
export const anchorSchema = z.strictObject({
  nodePath: z.array(z.int().nonnegative()).max(32),
  nodeName: z.string().max(200),
  triangle: z.int().nonnegative(),
  point: vectorSchema,
  normal: unitVector,
  orientation: quaternion,
});
export const surfaceAnchorBindingSchema = z.strictObject({
  id: z.uuid(),
  revision: geometryRevisionSchema,
  anchor: anchorSchema,
});
export const customPlacementSchema = surfaceAnchorBindingSchema.extend({
  kind: z.literal("custom-surface"),
  stone: stoneAppearanceSchema,
  setting: z.enum(["rim", "prongs", "flush"]),
  pairedWith: z.uuid().optional(),
  warnings: z.array(warningSchema).max(5),
  review: z.literal("technical-review-required"),
});
export type Anchor = z.infer<typeof anchorSchema>;
export type SurfaceAnchorBinding = z.infer<typeof surfaceAnchorBindingSchema>;
export type Vec3 = z.infer<typeof vectorSchema>;
export type GeometryRevision = z.infer<typeof geometryRevisionSchema>;
export type StoneAppearance = z.infer<typeof stoneAppearanceSchema>;
export type PlacementWarning = z.infer<typeof warningSchema>;
export type CustomPlacement = z.infer<typeof customPlacementSchema>;
export type PlacementDimensions = z.infer<typeof placementDimensionsSchema>;
export type PlacementBlock = "RAY_MISS" | "BODY_UNAVAILABLE" | "INVALID_INPUT" | "REVISION_MISMATCH" |
  "SCALE_UNAVAILABLE" | "OVERLAP" | "PROTECTED_ENGRAVING" | "PROHIBITED_SURFACE" | "SYMMETRY_UNAVAILABLE" | "PLACEMENT_LIMIT" |
  "SETTING_UNAVAILABLE";
export type PlacementResult = { status: "blocked"; reason: PlacementBlock } |
  { status: "valid-preview" | "preview-with-concerns"; placement: CustomPlacement };

export function sameGeometry(a: GeometryRevision, b: GeometryRevision) {
  return a.designId === b.designId && a.revisionId === b.revisionId && a.assetId === b.assetId;
}

export const placementLimit = 24;
export function matchesStonePlacements(revision: GeometryRevision, placements: readonly CustomPlacement[]) {
  const byId = new Map(placements.map((placement) => [placement.id, placement]));
  return byId.size === placements.length && placements.every((placement) =>
    sameGeometry(placement.revision, revision) && (!placement.pairedWith ||
      placement.pairedWith !== placement.id && byId.get(placement.pairedWith)?.pairedWith === placement.id));
}

export const legacyPlacementSnapshotSchema = z.strictObject({
  version: z.literal(1), revision: geometryRevisionSchema, placements: z.array(customPlacementSchema).max(placementLimit),
}).refine(({ revision, placements }) => matchesStonePlacements(revision, placements) &&
  placements.every(({ setting }) => setting !== "flush"));

export function serializePlacements(revision: GeometryRevision, placements: readonly CustomPlacement[]) {
  return JSON.stringify(legacyPlacementSnapshotSchema.parse({ version: 1, revision, placements }));
}

export function readPlacements(raw: string, revision: GeometryRevision) {
  if (raw.length > 100_000) return undefined;
  try {
    const restored = legacyPlacementSnapshotSchema.safeParse(JSON.parse(raw)).data;
    return restored && sameGeometry(restored.revision, revision) ? restored.placements : undefined;
  } catch { return undefined; }
}
