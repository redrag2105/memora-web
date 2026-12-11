import { z } from "zod";
import { accountRingConstraintsSchema, editablePlacementStatus, fingerprintPlacementReferenceSchema } from "./account-ring-constraints.ts";
import { soundwaveDuration } from "./account-soundwave.ts";
import { privateRecording } from "./personalization-audio.ts";
import { designPreview } from "./account-design-review.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const revision = z.string().regex(/^[0-9a-f]{64}$/);
const surfaceId = z.string().min(1).max(120);
const measurement = z.number().min(-1000).max(1000);
const coordinates = z.object({
  center: measurement, heightMm: measurement, sizeMm: measurement.positive(), rotationDeg: measurement,
});
const supportedSurface = z.enum(["PLANE", "CYLINDER"]);
const ringLabel = z.object({ itemNo: z.int().min(1).max(2), templateName: z.string().min(1).max(500) }).optional();
const arSuggestions = {
  SOUNDWAVE: z.enum(["CHANGE_STYLE", "CHOOSE_ANOTHER_SEGMENT"]),
  FINGERPRINT: z.enum(["ENLARGE", "CHOOSE_ANOTHER_VERSION"]),
};
const arSuggestion = z.union([arSuggestions.SOUNDWAVE, arSuggestions.FINGERPRINT]);
const weakVerdict = z.enum(["YEU", "KHONG_QUET_DUOC"]);
const arVerdict = z.enum(["TOT", "DAT", "YEU", "KHONG_QUET_DUOC", "PENDING"]);
const placementAr = z.object({ data: z.object({ placement: z.object({ arCheck: z.object({ verdict: arVerdict }) }) }) });
export function readPlacementArVerdict(payload: unknown) {
  return placementAr.safeParse(payload).data?.data.placement.arCheck.verdict;
}
const storedArWarning = z.object({ data: z.object({ placement: z.object({
  arCheck: z.object({ verdict: weakVerdict }),
  arWarning: z.object({ verdict: weakVerdict, suggestion: arSuggestion }),
}) }) });

export function readPlacementArAdvice(payload: unknown, kind: keyof typeof arSuggestions) {
  const placement = storedArWarning.safeParse(payload).data?.data.placement;
  if (placement?.arWarning.verdict !== placement?.arCheck.verdict) return;
  return arSuggestions[kind].safeParse(placement?.arWarning.suggestion).data;
}
export const placementCheckQuery = z.strictObject({ order: id, ring: id, version: id });
export const placementCheckInput = z.strictObject({
  orderId: id, ringId: id, versionId: id, surfaceId, revision, ...coordinates.shape,
});
export const soundwavePlacementCheckQuery = placementCheckQuery.extend({ package: z.literal("SOUNDWAVE") });
export const soundwavePlacementCheckInput = z.strictObject({
  package: z.literal("SOUNDWAVE"), orderId: id, ringId: id, versionId: id, revision,
  segmentStartMs: z.int().min(0).max(27_000),
  waveStyle: z.enum(["CLASSIC", "HAIRLINE", "OSCILLOSCOPE"]),
});
export const soundwavePlacementCheckViewSchema = z.object({
  revision, durationMs: soundwaveDuration,
  ring: ringLabel,
  segmentStartMs: soundwavePlacementCheckInput.shape.segmentStartMs,
  waveStyle: soundwavePlacementCheckInput.shape.waveStyle,
  canSave: z.literal(true).optional(),
  hasPlacement: z.literal(true).optional(),
  memoryEnabled: z.literal(true).optional(),
  arAdvice: arSuggestions.SOUNDWAVE.optional(),
  arVerdict: arVerdict.optional(),
  recording: privateRecording.optional(),
  preview: designPreview.optional(),
}).refine(({ segmentStartMs, durationMs }) => segmentStartMs + 3000 <= durationMs);
export const placementCheckViewSchema = accountRingConstraintsSchema.extend({
  surface: z.object({ id: surfaceId, type: supportedSurface }), initial: coordinates, datum: coordinates.optional(), revision, canSave: z.literal(true).optional(),
  ring: ringLabel, arAdvice: arSuggestions.FINGERPRINT.optional(),
  hasPlacement: z.literal(true).optional(), memoryEnabled: z.literal(true).optional(), preview: designPreview.optional(),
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
    editable: z.boolean().default(false),
    versionStatus: z.union([editablePlacementStatus, z.enum(["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED", "CUSTOMER_CONFIRMED", "APPROVED", "LOCKED"])]),
    constraints: reference.shape.constraints.extend({
      surfaces: z.array(surfaceSchema).min(1),
      mappingVersion: z.string().max(120).default(""),
      constraintsHash: z.string().regex(/^[0-9a-f]{64}$/i),
      defaultPlacement: physicalPlacement.optional(),
    }),
    placement: physicalPlacement.extend({
      ...surfaceSchema.shape, placementHash: z.string().regex(/^[0-9a-f]{64}$/i).optional(),
      updatedAt: z.iso.datetime({ offset: true }).optional(),
    }).optional(),
  }),
});

export function readPlacementCheckContext(payload: unknown, binding: { ringId: string; versionId: string; sourceId: string }, allowReadOnly = false) {
  const data = trustedPlacement.safeParse(payload).data?.data;
  if (!data || data.ringItemId !== binding.ringId || data.ringItemVersionId !== binding.versionId ||
      data.sourceId !== binding.sourceId || (!allowReadOnly && (!data.editable || !editablePlacementStatus.safeParse(data.versionStatus).success))) return null;
  const { surfaces, mappingVersion, constraintsHash, defaultPlacement, sizeMinMm, sizeMaxMm, rotationMinDeg, rotationMaxDeg } = data.constraints;
  if (new Set(surfaces.map((surface) => surface.surfaceId)).size !== surfaces.length) return null;
  const stored = data.placement;
  const surface = stored
    ? surfaces.find((candidate) => candidate.surfaceId === stored.surfaceId && candidate.surfaceType === stored.surfaceType)
    : surfaces.length === 1 && surfaces[0].surfaceType !== "UNROLLED_ARC" ? surfaces[0] : undefined;
  const settings = stored ?? defaultPlacement;
  if (!surface || surface.surfaceType === "UNROLLED_ARC" || !settings) return null;
  const { centerUMm, centerAngleDeg, centerVMm, sizeMm, rotationDeg } = settings;
  const center = surface.surfaceType === "PLANE" ? centerUMm : centerAngleDeg;
  if (center === undefined || (surface.surfaceType === "PLANE" ? centerAngleDeg !== undefined : centerUMm !== undefined)) return null;
  const view = placementCheckViewSchema.omit({ revision: true }).safeParse({
    surface: { id: surface.surfaceId, type: surface.surfaceType },
    initial: { center, heightMm: centerVMm, sizeMm, rotationDeg },
    ...(surface.surfaceType === "PLANE" && defaultPlacement?.centerUMm !== undefined && { datum: {
      center: defaultPlacement.centerUMm, heightMm: defaultPlacement.centerVMm, sizeMm: defaultPlacement.sizeMm, rotationDeg: defaultPlacement.rotationDeg,
    } }),
    sizeMm: { min: sizeMinMm, max: sizeMaxMm },
    ...(rotationMinDeg !== undefined && rotationMaxDeg !== undefined && {
      rotationDeg: { min: rotationMinDeg, max: rotationMaxDeg },
    }),
  }).data;
  return view ? {
    view, mappingVersion, constraintsHash, versionStatus: data.versionStatus, editable: data.editable,
    ...(stored?.placementHash && stored.updatedAt && { saved: { hash: stored.placementHash, updatedAt: stored.updatedAt } }),
  } : null;
}

export function isSavedFingerprintPlacement(
  stored: ReturnType<typeof readPlacementCheckContext>,
  selected: z.output<typeof placementCheckInput>,
) {
  const view = stored?.view;
  return stored?.versionStatus === "DRAFT" && Boolean(stored.saved) && view?.surface.id === selected.surfaceId &&
    view.initial.center === selected.center && view.initial.heightMm === selected.heightMm &&
    view.initial.sizeMm === selected.sizeMm && view.initial.rotationDeg === selected.rotationDeg;
}

// The stored placement's artwork binding is not exposed. Only use the
// saved placement details to detect changes to the context.
const soundwavePlacement = z.object({ statusCode: z.literal(200), data: z.object({
  ringItemId: id, ringItemVersionId: id, sourceId: id, personalizationPackage: z.literal("SOUNDWAVE"),
  editable: z.literal(true), versionStatus: editablePlacementStatus,
  constraints: z.object({
    mappingVersion: z.string().max(120).default(""), constraintsHash: z.string().regex(/^[0-9a-f]{64}$/i),
  }),
  placement: z.object({
    placementHash: z.string().regex(/^[0-9a-f]{64}$/i),
    updatedAt: z.iso.datetime({ offset: true }),
    segmentStartMs: soundwavePlacementCheckInput.shape.segmentStartMs.optional(),
    segmentEndMs: z.int().min(3000).max(30_000).optional(),
    waveStyle: soundwavePlacementCheckInput.shape.waveStyle.optional(),
  }).optional(),
}) });

export function readSoundwavePlacementCheckContext(payload: unknown, binding: { ringId: string; versionId: string; sourceId: string }) {
  const data = soundwavePlacement.safeParse(payload).data?.data;
  return data?.ringItemId === binding.ringId && data.ringItemVersionId === binding.versionId &&
    data.sourceId === binding.sourceId ? data : null;
}

export function isSavedSoundwavePlacement(
  saved: ReturnType<typeof readSoundwavePlacementCheckContext>,
  selected: Pick<z.output<typeof soundwavePlacementCheckInput>, "segmentStartMs" | "waveStyle">,
) {
  const placement = saved?.placement;
  return saved?.versionStatus === "DRAFT" && placement?.segmentStartMs === selected.segmentStartMs &&
    placement.segmentEndMs === selected.segmentStartMs + 3000 && placement.waveStyle === selected.waveStyle;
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
  SEGMENT_OUT_OF_RANGE: "Choose a three-second segment within the recording.",
  INVALID_WAVECODE_STYLE: "Choose a supported SoundWave style.",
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
