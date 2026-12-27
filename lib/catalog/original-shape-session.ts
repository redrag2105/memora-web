import { z } from "zod";
import { customPlacementSchema, placementLimit } from "../design-geometry/custom-placement.ts";
import { geometryFixtures } from "../design-geometry/fixture-models.ts";
import { matchesSurfacePlacements, surfaceChoicesSchema, surfaceEngravingList, type SurfaceChoices } from "../design-geometry/surface-placements.ts";
import { signatureBindingSchema, supportsDigitalSignature } from "./mf01-configuration.ts";
import { publicCatalogMaterialCodeSchema, publicCatalogMaterialNames } from "./public-catalog.ts";
import { artisanCapabilities, artisanFinish, artisanMaterial, artisanMaterialLook } from "./artisan-options.ts";
import { memoraSizeOptions } from "./memora-size-measurements.ts";
import { isShapePrompt } from "./shape-guide.ts";

export const shapeAttemptLimit = 3;
const prompt = z.string().min(12).max(1200);
const referenceList = z.array(z.uuid()).max(3);
export const shapeArtifactSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("reference-image"), id: z.string(), src: z.string() }),
  z.strictObject({ kind: z.literal("concept-image"), id: z.string(), src: z.string() }),
  z.strictObject({ kind: z.literal("fixture-glb"), fixture: z.enum(["band", "sculptural"]) }),
  z.strictObject({ kind: z.literal("verified-glb"), assetId: z.string(), modelUrl: z.url() }),
  z.strictObject({ kind: z.literal("generated-glb"), assetId: z.uuid(), version: z.literal(1), meshCount: z.number().int().positive() }),
]);
const fixtureArtifact = shapeArtifactSchema.options[2];
const generatedArtifact = shapeArtifactSchema.options[4];
export const shapeJobSchema = z.strictObject({
  id: z.uuid(), designId: z.uuid(), parentId: z.uuid().optional(), prompt,
  referenceIds: referenceList,
});
const attempt = shapeJobSchema.extend({
  engine: z.literal("meshy").optional(),
  failureNote: z.string().max(200).optional(),
  status: z.enum(["pending", "succeeded", "failed", "cancelled"]),
  artifact: z.union([fixtureArtifact, generatedArtifact]).optional(),
}).refine((entry) => (entry.status === "succeeded") === Boolean(entry.artifact) &&
  (!entry.artifact || (entry.engine === "meshy"
    ? entry.artifact.kind === "generated-glb" && entry.artifact.assetId === entry.id
    : entry.artifact.kind === "fixture-glb")));
export const originalEngravingServices = ["TEXT", "FINGERPRINT", "SOUNDWAVE"] as const;
export const originalStudioSteps = [
  { id: "shape", label: "Shape design" },
  { id: "material", label: "Material" },
  { id: "gemstone", label: "Gemstones" },
  { id: "size", label: "Ring size" },
  { id: "package", label: "Personalization" },
  { id: "ready", label: "Review" },
] as const;
export type OriginalStudioStep = (typeof originalStudioSteps)[number]["id"];
export type OriginalConfigurationStep = Exclude<OriginalStudioStep, "shape">;
const [, ...configurationSteps] = originalStudioSteps;
const originalConfigurationStep = z.enum(configurationSteps.map(({ id }) => id));
const catalogMaterialSelection = z.strictObject({
  materialId: z.uuid(),
  materialCode: publicCatalogMaterialCodeSchema,
  catalogVersion: signatureBindingSchema,
  finishId: signatureBindingSchema.optional(),
});
const configuration = z.strictObject({
  metal: z.enum(["yellow", "white", "rose"]).optional(),
  catalogMaterial: catalogMaterialSelection.optional(),
  materialSample: artisanMaterial.optional(),
  finishPreference: artisanFinish.optional(),
  materialCompatibility: z.literal("pending").optional(),
  size: z.string().max(12).optional(),
  sizeReference: z.strictObject({ system: z.literal("MEMORA_VN"), chart: z.literal("memora-vn-v1") }).optional(),
  ...surfaceChoicesSchema.shape,
  placements: z.array(customPlacementSchema).max(placementLimit),
  engravingPlacements: surfaceEngravingList.optional(),
  privateEngravingText: z.record(signatureBindingSchema, z.string().max(160)).optional(),
  memoryPreview: z.boolean().optional(),
  technicalReview: z.enum(["technical-review-required", "needs-revalidation"]).optional(),
}).transform((config) => config.memoryPreview && !supportsDigitalSignature(selectedOriginalEngravings(config) ?? [])
  ? { ...config, memoryPreview: undefined }
  : config);
export const shapeSessionSchema = z.strictObject({
  review: z.strictObject({
    text: z.string().max(1200), confirmed: prompt.optional(), parentId: z.uuid().optional(),
    confirmedContext: z.strictObject({ parentId: z.uuid().optional(), referenceIds: referenceList }).optional(),
    refinementFrom: z.int().nonnegative().optional(), direction: z.string().max(180).optional(), open: z.boolean().optional(),
  }).optional(),
  attempts: z.array(attempt).max(shapeAttemptLimit), selectedId: z.uuid().optional(),
  candidateId: z.uuid().optional(),
  reviewedId: z.uuid().optional(),
  configurationCursor: z.strictObject({ revisionId: z.uuid(), step: originalConfigurationStep, showShapeStudy: z.literal(true).optional() }).optional(),
  intentions: z.record(z.uuid(), z.record(z.string(), z.string().max(250))).optional(),
  configurations: z.record(z.uuid(), configuration),
  localBriefSaved: z.boolean().optional(),
}).refine(({ attempts, selectedId, candidateId, reviewedId, configurationCursor, intentions, configurations }) => {
  const seen = new Set<string>();
  const completed = new Map<string, ShapeAttempt>();
  let pending = 0;
  for (const entry of attempts) {
    if (seen.has(entry.id) || entry.parentId && !completed.has(entry.parentId)) return false;
    seen.add(entry.id);
    if (entry.status === "pending") pending++;
    if (entry.status === "succeeded") completed.set(entry.id, entry);
  }
  return pending <= 1 && (!selectedId || completed.has(selectedId)) && (!reviewedId || reviewedId === selectedId) &&
    (!candidateId || completed.has(candidateId) && candidateId !== selectedId) &&
    (!configurationCursor || configurationCursor.revisionId === selectedId) &&
    Object.keys(intentions ?? {}).every((id) => seen.has(id)) &&
    Object.entries(configurations).every(([id, config]) => matchesShapeConfiguration(completed.get(id), config));
});
export type ShapeSession = z.infer<typeof shapeSessionSchema>;
export type ShapeAttempt = z.infer<typeof attempt>;
export type ShapeArtifact = z.infer<typeof shapeArtifactSchema>;
export type ShapeConfiguration = z.infer<typeof configuration>;
export type ShapeConfigurationEdit = (current: ShapeConfiguration) => ShapeConfiguration;
export type ShapeJob = z.infer<typeof shapeJobSchema>;
type ShapeReview = NonNullable<ShapeSession["review"]>;
export const initialShapeSession: ShapeSession = { attempts: [], configurations: {} };
export const emptyShapeConfiguration: ShapeConfiguration = { placements: [] };

const visualCatalogMetal = {
  YG18K: "yellow", WG14K: "white", WG18K: "white", RG18K: "rose", PT950: "white",
} as const;

export function originalMaterialAppearance(config: ShapeConfiguration) {
  return config.catalogMaterial ? visualCatalogMetal[config.catalogMaterial.materialCode] :
    artisanMaterialLook(config.materialSample)?.[0] ?? config.metal;
}

export function originalMaterialLabel(config: ShapeConfiguration) {
  if (config.catalogMaterial) return publicCatalogMaterialNames[config.catalogMaterial.materialCode];
  if (config.materialSample) return artisanCapabilities.materials.find(({ id }) => id === config.materialSample)?.name;
  return config.metal && { white: "White gold", yellow: "Yellow gold", rose: "Rose gold" }[config.metal];
}

export function activeOriginalEngravingPlacements(config: ShapeConfiguration) {
  const selected = selectedOriginalEngravings(config);
  const inactive = new Set(config.inactiveEngravingIds);
  return config.engravingPlacements?.filter(({ id, service }) => selected?.includes(service) && !inactive.has(id)) ?? [];
}

/** Apply an explicit service choice. Only the existing revision-bound Undo can re-enable its old layouts. */
export function chooseOriginalEngravings(config: ShapeConfiguration, next: NonNullable<ShapeConfiguration["personalization"]>): ShapeConfiguration {
  const previous = selectedOriginalEngravings(config);
  const inactive = new Set(config.inactiveEngravingIds);
  // Include layouts hidden by older drafts that only stored a service-level switch.
  const engravingPlacements = config.engravingPlacements?.filter(({ id, service, artwork }) => {
    if (previous?.includes(service) && next.includes(service)) return true;
    if (artwork.kind !== "source-preview") return false;
    inactive.add(id);
    return true;
  });
  return { ...config, engraving: undefined, personalization: next,
    engravingPlacements, soundwaveSourcePlan: next.includes("SOUNDWAVE") && previous?.includes("SOUNDWAVE")
      ? config.soundwaveSourcePlan : undefined,
    inactiveEngravingIds: inactive.size ? [...inactive] : undefined };
}

export function originalEngravingText(config: ShapeConfiguration, layout: string) {
  const text = config.privateEngravingText;
  return text && Object.hasOwn(text, layout) ? text[layout] : undefined;
}

export function migrateOriginalEngravingText(session: ShapeSession): ShapeSession {
  let changed = false;
  const configurations = Object.fromEntries(Object.entries(session.configurations).map(([id, config]) => {
    if (!config.engravingPlacements?.some(({ previewText }) => previewText !== undefined)) return [id, config];
    changed = true;
    const privateEngravingText = { ...config.privateEngravingText };
    const engravingPlacements = config.engravingPlacements.map(({ previewText, ...mark }) => {
      if (previewText !== undefined && !Object.hasOwn(privateEngravingText, mark.layoutRevision)) {
        Object.defineProperty(privateEngravingText, mark.layoutRevision, { value: previewText, enumerable: true });
      }
      return mark;
    });
    return [id, { ...config, engravingPlacements, privateEngravingText }];
  }));
  return changed ? { ...session, configurations } : session;
}

function effectiveConfiguration(config: ShapeConfiguration) {
  const current = configuration.parse(config);
  return JSON.stringify({
    ...current, technicalReview: undefined, memoryPreview: undefined, metal: originalMaterialAppearance(current),
    engraving: undefined, personalization: selectedOriginalEngravings(current)?.slice().sort(),
    soundwaveSourcePlan: selectedOriginalEngravings(current)?.includes("SOUNDWAVE") ? current.soundwaveSourcePlan : undefined,
    engravingPlacements: activeOriginalEngravingPlacements(current), inactiveEngravingIds: undefined,
  });
}

function matchesShapeConfiguration(entry: ShapeAttempt | undefined, config: ShapeConfiguration) {
  if (!entry?.artifact || config.gemstoneChoice === "none" && config.placements.length > 0) return false;
  const engravings = config.engravingPlacements ?? [];
  const ids = new Set(engravings.map(({ id }) => id));
  return (!config.inactiveEngravingIds || config.inactiveEngravingIds.every((id) => ids.has(id))) &&
    matchesSurfacePlacements(shapeGeometry(entry), config.placements, engravings) &&
    (entry.artifact.kind !== "generated-glb" ||
      config.placements.every(({ stone, pairedWith }) => stone.dimensions.unit === "normalized" && !pairedWith) &&
      engravings.every(({ dimensions }) => dimensions.unit === "normalized"));
}

export function updateOriginalShapeConfiguration(session: ShapeSession, revisionId: string, edit: ShapeConfigurationEdit): ShapeSession {
  if (session.selectedId !== revisionId) return session;
  const entry = session.attempts.find((attempt) => attempt.id === revisionId && attempt.status === "succeeded");
  if (!entry) return session;
  const current = session.configurations[revisionId] ?? emptyShapeConfiguration;
  const proposed = edit(current);
  if (proposed === current) return session;
  const next = configuration.safeParse(proposed).data;
  if (!next || !matchesShapeConfiguration(entry, next)) return session;
  if (current.catalogMaterial && next.metal !== current.metal &&
      JSON.stringify(next.catalogMaterial) === JSON.stringify(current.catalogMaterial) &&
      next.metal !== originalMaterialAppearance(current)) next.catalogMaterial = undefined;
  if (next.catalogMaterial) next.metal = originalMaterialAppearance(next);
  if (next.size !== current.size) next.sizeReference = next.size && memoraSizeOptions.includes(next.size)
    ? { system: "MEMORA_VN", chart: "memora-vn-v1" } : undefined;
  if (JSON.stringify(configuration.parse(current)) === JSON.stringify(next)) return session;
  const changed = effectiveConfiguration(current) !== effectiveConfiguration(next);
  if (changed && current.technicalReview) next.technicalReview = "needs-revalidation";
  return { ...session, reviewedId: changed ? undefined : session.reviewedId,
    configurations: { ...session.configurations, [revisionId]: next } };
}

export function selectOriginalShape(session: ShapeSession, revisionId: string): ShapeSession {
  if (revisionId === session.selectedId || !session.attempts.some(({ id, status }) => id === revisionId && status === "succeeded")) return session;
  const previous = session.selectedId ? session.configurations[session.selectedId] : undefined;
  const configuration = session.configurations[revisionId];
  const previousIntent = session.selectedId ? session.intentions?.[session.selectedId] : undefined;
  const intent = session.intentions?.[revisionId];
  return {
    ...session, selectedId: revisionId, candidateId: undefined, reviewedId: undefined,
    review: session.review && { ...session.review, open: false },
    configurationCursor: { revisionId, step: "material" },
    ...(previousIntent && { intentions: { ...session.intentions, [revisionId]: { ...previousIntent, ...intent } } }),
    configurations: configuration || !previous ? session.configurations : {
      ...session.configurations,
      [revisionId]: { ...emptyShapeConfiguration, metal: originalMaterialAppearance(previous),
        ...(previous.catalogMaterial && { catalogMaterial: previous.catalogMaterial }),
        ...(previous.materialSample && { materialSample: previous.materialSample }),
        ...(previous.finishPreference && { finishPreference: previous.finishPreference }),
        ...((previous.catalogMaterial || previous.materialSample || previous.metal || previous.finishPreference) && { materialCompatibility: "pending" }),
        size: previous.size, ...(previous.sizeReference && { sizeReference: previous.sizeReference }),
        engraving: previous.engraving, personalization: previous.personalization,
        ...(previous.soundwaveSourcePlan && { soundwaveSourcePlan: previous.soundwaveSourcePlan }),
        ...(previous.gemstoneChoice && { gemstoneChoice: previous.gemstoneChoice }),
        ...(previous.settingPreference && { settingPreference: previous.settingPreference }),
        ...(previous.gemstonePreference && { gemstonePreference: previous.gemstonePreference }) },
    },
  };
}

export function shapeGeometry(entry: ShapeAttempt) {
  const artifact = entry.artifact;
  return { designId: entry.designId, revisionId: entry.id, assetId: artifact?.kind === "fixture-glb"
    ? geometryFixtures[artifact.fixture].assetId : artifact ? `${artifact.assetId}:v${artifact.version}` : "" };
}

export function selectedOriginalEngravings(configuration: Pick<SurfaceChoices, "personalization" | "engraving">) {
  if (configuration.personalization) return configuration.personalization;
  if (!configuration.engraving) return undefined;
  return configuration.engraving === "NONE" ? [] : [configuration.engraving];
}

export function confirmShapeReview(review: ShapeReview, referenceIds: string[]) {
  const text = review.text.trim();
  if (!isShapePrompt(text) || !referenceList.safeParse(referenceIds).success ||
    !referenceIds.length && /the chosen outline from the visual reference/i.test(text)) return;
  return { ...review, text, confirmed: text, confirmedContext: { referenceIds: [...referenceIds], parentId: review.parentId } };
}

export function hasShapeConfirmation(review: ShapeReview | undefined, referenceIds: string[]) {
  const context = review?.confirmedContext;
  return Boolean(review && context && review.confirmed === review.text && isShapePrompt(review.text) &&
    context.parentId === review.parentId && context.referenceIds.length === referenceIds.length &&
    context.referenceIds.every((id, index) => id === referenceIds[index]));
}

export function queueShape(session: ShapeSession, designId: string, id: string, referenceIds: string[], engine?: ShapeAttempt["engine"]) {
  const review = session.review;
  if (!review || !hasShapeConfirmation(review, referenceIds) || session.attempts.length >= shapeAttemptLimit ||
    session.attempts.some((entry) => entry.status === "pending" || entry.id === id) ||
    (review.parentId && !session.attempts.some((entry) => entry.id === review.parentId && entry.status === "succeeded"))) return;
  const pending = shapeJobSchema.safeParse({ id, designId, prompt: review.text, parentId: review.parentId, referenceIds }).data;
  if (!pending) return;
  return { ...session, attempts: [...session.attempts, { ...pending, ...(engine && { engine }), status: "pending" as const }] };
}

export function settleShape(session: ShapeSession, designId: string, result: ShapeAttempt) {
  const pending = session.attempts.find((item) => item.status === "pending" && item.id === result.id);
  if (!pending || pending.designId !== designId || result.designId !== designId || pending.parentId !== result.parentId || pending.engine !== result.engine ||
    pending.prompt !== result.prompt || pending.referenceIds.length !== result.referenceIds.length ||
    pending.referenceIds.some((id, index) => id !== result.referenceIds[index]) ||
    result.status === "pending" || !attempt.safeParse(result).success) return session;
  return { ...session, attempts: session.attempts.map((item) => item === pending ? {
    ...pending, status: result.status, artifact: result.artifact, failureNote: result.failureNote,
  } : item) };
}

export function recoverShapeSession(session: ShapeSession) {
  return { ...session, attempts: session.attempts.map((entry) => entry.status === "pending" && !entry.engine ? { ...entry, status: "cancelled" as const } : entry) };
}

export function shapeAttemptLedgerKey(session: ShapeSession | undefined) {
  return JSON.stringify(session?.attempts.map((entry) => attempt.parse(entry)) ?? []);
}

export async function runShapeFixture(entry: ShapeAttempt, index: number, signal: AbortSignal, fail: boolean): Promise<ShapeAttempt> {
  if (process.env.NODE_ENV !== "development") throw new Error("Shape fixture unavailable.");
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", cancel); resolve(); }, 1500);
    signal.addEventListener("abort", cancel, { once: true });
  });
  return fail ? { ...entry, status: "failed" } :
    { ...entry, status: "succeeded", artifact: { kind: "fixture-glb", fixture: index % 2 === 0 ? "band" : "sculptural" } };
}
