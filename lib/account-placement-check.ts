import { z } from "zod";
import { accountRingConstraintsSchema, fingerprintPlacementReferenceSchema } from "./account-ring-constraints.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const revision = z.string().regex(/^[0-9a-f]{64}$/);
const surfaceId = z.string().min(1).max(120);
const measurement = z.number().min(-1000).max(1000);
const coordinates = z.object({
  center: measurement, heightMm: measurement, sizeMm: measurement.positive(), rotationDeg: measurement,
});
const supportedSurface = z.enum(["PLANE", "CYLINDER"]);
export const placementCheckQuery = z.strictObject({ order: id, ring: id, version: id });
export const placementCheckInput = z.strictObject({
  orderId: id, ringId: id, versionId: id, surfaceId, revision, ...coordinates.shape,
});
export const placementCheckViewSchema = accountRingConstraintsSchema.extend({
  surface: z.object({ id: surfaceId, type: supportedSurface }), initial: coordinates, revision,
});
export const placementCheckResultSchema = z.discriminatedUnion("valid", [
  z.object({ valid: z.literal(true) }),
  z.object({ valid: z.literal(false), violations: z.array(z.string().min(1).max(160)).min(1).max(16) }),
]);

const reference = fingerprintPlacementReferenceSchema.shape.data;
const physicalPlacement = z.object({
  centerUMm: measurement.optional(), centerAngleDeg: measurement.optional(),
  // Non-optional proto3 doubles can be omitted when zero.
  centerVMm: measurement.default(0), sizeMm: measurement.positive(), rotationDeg: measurement.default(0),
});
const surfaceSchema = z.object({ surfaceId, surfaceType: z.enum(["PLANE", "CYLINDER", "UNROLLED_ARC"]) });
const trustedPlacement = fingerprintPlacementReferenceSchema.extend({
  data: reference.extend({
    editable: z.literal(true),
    versionStatus: z.enum(["DRAFT", "CHANGES_REQUESTED", "READY_FOR_REVIEW"]),
    constraints: reference.shape.constraints.extend({
      surfaces: z.array(surfaceSchema).min(1),
      mappingVersion: z.string().max(120).default(""),
      constraintsHash: z.string().regex(/^[0-9a-f]{64}$/i),
      defaultPlacement: physicalPlacement.optional(),
    }),
    placement: physicalPlacement.extend(surfaceSchema.shape).optional(),
  }),
});

export function readPlacementCheckContext(payload: unknown, binding: { ringId: string; versionId: string; sourceId: string }) {
  const data = trustedPlacement.safeParse(payload).data?.data;
  if (!data || data.ringItemId !== binding.ringId || data.ringItemVersionId !== binding.versionId ||
      data.sourceId !== binding.sourceId) return null;
  const { surfaces, mappingVersion, constraintsHash, defaultPlacement, sizeMinMm, sizeMaxMm, rotationMinDeg, rotationMaxDeg } = data.constraints;
  if (new Set(surfaces.map((surface) => surface.surfaceId)).size !== surfaces.length) return null;
  const stored = data.placement;
  const surface = stored
    ? surfaces.find((candidate) => candidate.surfaceId === stored.surfaceId && candidate.surfaceType === stored.surfaceType)
    : surfaces.length === 1 && surfaces[0].surfaceType === "PLANE" ? surfaces[0] : undefined;
  const settings = stored ?? defaultPlacement;
  if (!surface || surface.surfaceType === "UNROLLED_ARC" || !settings) return null;
  const { centerUMm, centerAngleDeg, centerVMm, sizeMm, rotationDeg } = settings;
  const center = surface.surfaceType === "PLANE" ? centerUMm : centerAngleDeg;
  if (center === undefined || (surface.surfaceType === "PLANE" ? centerAngleDeg !== undefined : centerUMm !== undefined)) return null;
  const view = placementCheckViewSchema.omit({ revision: true }).safeParse({
    surface: { id: surface.surfaceId, type: surface.surfaceType },
    initial: { center, heightMm: centerVMm, sizeMm, rotationDeg },
    sizeMm: { min: sizeMinMm, max: sizeMaxMm },
    ...(rotationMinDeg !== undefined && rotationMaxDeg !== undefined && {
      rotationDeg: { min: rotationMinDeg, max: rotationMaxDeg },
    }),
  }).data;
  return view ? { view, mappingVersion, constraintsHash, versionStatus: data.versionStatus } : null;
}

const validation = z.object({
  statusCode: z.literal(200),
  data: z.object({
    valid: z.boolean().default(false),
    violations: z.array(z.object({ code: z.string().min(1).max(80) })).max(16).default([]),
    placementHash: z.string().regex(/^[0-9a-f]{64}$/i).optional(),
  }),
});
const violationLabels: Readonly<Record<string, string>> = {
  SIZE_OUT_OF_RANGE: "Choose an engraving size within the allowed range.",
  ROTATION_OUT_OF_RANGE: "Choose a rotation within the allowed range.",
  OUTSIDE_BOUNDARY: "Move the engraving inside the available area.",
  FORBIDDEN_ZONE: "Move the engraving away from the restricted area.",
  INVALID_HULL: "The fingerprint outline could not be checked.",
};

export function readPlacementCheckResult(payload: unknown): z.output<typeof placementCheckResultSchema> {
  const { data } = validation.parse(payload);
  if (data.valid && data.placementHash && !data.violations.length) return { valid: true };
  if (!data.valid && !data.placementHash && data.violations.length) return {
    valid: false,
    violations: [...new Set(data.violations.map(({ code }) =>
      Object.hasOwn(violationLabels, code) ? violationLabels[code] : "These settings could not be validated.",
    ))],
  };
  throw new Error("Unexpected placement check result");
}
