import { z } from "zod";
import { engravingServiceSchema, engravingSourceReadiness, signatureBindingSchema,
  type EngravingIntent, type SignatureScope } from "../catalog/mf01-configuration.ts";
import { customPlacementSchema, geometryRevisionSchema, legacyPlacementSnapshotSchema,
  matchesStonePlacements, placementDimensionsSchema, placementLimit, sameGeometry, stoneAppearanceSchema, surfaceAnchorBindingSchema,
  type CustomPlacement, type GeometryRevision, type PlacementBlock } from "./custom-placement.ts";

const artworkReference = z.strictObject({ ref: signatureBindingSchema, version: signatureBindingSchema });
export const surfaceArtworkSchema = z.discriminatedUnion("kind", [
  artworkReference.extend({ kind: z.literal("sample") }),
  artworkReference.extend({
    kind: z.literal("source-preview"), ownerScope: signatureBindingSchema, source: artworkReference,
  }),
]);
export const surfaceEngravingSchema = surfaceAnchorBindingSchema.extend({
  kind: z.literal("surface-engraving"),
  service: engravingServiceSchema,
  side: z.enum(["inner", "outer", "side"]),
  zoneId: signatureBindingSchema,
  layoutRevision: signatureBindingSchema,
  fontId: signatureBindingSchema.optional(),
  styleId: signatureBindingSchema.optional(),
  fingerprintPreference: z.strictObject({
    hand: z.enum(["left", "right"]).optional(),
    finger: z.enum(["thumb", "index", "middle", "ring", "little"]).optional(),
  }).optional(),
  artwork: surfaceArtworkSchema,
  dimensions: placementDimensionsSchema,
  requestedWidthMm: z.number().positive().max(50).optional(),
  previewText: z.string().max(160).optional(),
  review: z.literal("technical-review-required"),
}).refine(({ service, previewText, artwork, fingerprintPreference }) =>
  (fingerprintPreference === undefined || service === "FINGERPRINT") &&
  (previewText === undefined || service === "TEXT" && artwork.kind === "sample"));
export type SurfaceEngraving = z.infer<typeof surfaceEngravingSchema>;
// Transport budget for local geometry and history. Service eligibility is a separate policy.
export const surfaceSnapshotByteLimit = 192 * 1024;
function withinGeometryBudget(raw: string) {
  return raw.length <= surfaceSnapshotByteLimit && new TextEncoder().encode(raw).length <= surfaceSnapshotByteLimit;
}
export const surfaceEngravingList = z.array(surfaceEngravingSchema).refine((records) => withinGeometryBudget(JSON.stringify(records)));
export const surfaceChoicesSchema = z.strictObject({
  gemstoneChoice: z.literal("none").optional(),
  settingPreference: z.literal("flush").optional(),
  gemstonePreference: z.strictObject({ stone: stoneAppearanceSchema, setting: customPlacementSchema.shape.setting }).optional(),
  engraving: z.enum(["NONE", "TEXT", "FINGERPRINT", "SOUNDWAVE"]).optional(),
  personalization: z.array(engravingServiceSchema).max(3).refine((items) => new Set(items).size === items.length).optional(),
  soundwaveSourcePlan: z.literal("after-deposit").optional(),
  inactiveEngravingIds: z.array(surfaceAnchorBindingSchema.shape.id).refine((ids) => new Set(ids).size === ids.length).optional(),
});
export type SurfaceChoices = z.infer<typeof surfaceChoicesSchema>;

export function surfaceChoices({ gemstoneChoice, settingPreference, gemstonePreference, engraving, personalization, soundwaveSourcePlan, inactiveEngravingIds }: SurfaceChoices): SurfaceChoices {
  return { gemstoneChoice, settingPreference, gemstonePreference, engraving, personalization, soundwaveSourcePlan, inactiveEngravingIds };
}
export type SurfacePlacement = CustomPlacement | SurfaceEngraving;
export type SurfacePlacementIntent = { revision: GeometryRevision; moving?: string; snap: boolean };
export type SurfaceInteraction = { mode: "orbit" } |
  (SurfacePlacementIntent & (
    { mode: "gemstone"; stone: CustomPlacement["stone"]; setting: CustomPlacement["setting"]; symmetric: boolean } |
    { mode: "engraving"; engraving: Omit<SurfaceEngraving, "id" | "revision" | "anchor" | "review" | "kind"> }
  ));
export type SurfacePlacementPlan<T extends SurfacePlacement> = { status: "blocked"; reason: PlacementBlock } |
  { status: "preview"; additions: T[]; replaced: readonly string[] };

export function matchesSurfacePlacements(revision: GeometryRevision, stones: readonly CustomPlacement[],
  engravings: readonly SurfaceEngraving[]) {
  const ids = new Set(stones.map(({ id }) => id));
  const layouts = new Set<string>();
  return matchesStonePlacements(revision, stones) && engravings.every(({ id, layoutRevision, revision: anchorRevision }) => {
    if (ids.has(id) || layouts.has(layoutRevision) || !sameGeometry(revision, anchorRevision)) return false;
    ids.add(id);
    layouts.add(layoutRevision);
    return true;
  });
}

export function ownsSurfaceArtwork(engravings: readonly SurfaceEngraving[], ownerScope: string) {
  return engravings.every(({ artwork }) => artwork.kind === "sample" || artwork.ownerScope === ownerScope);
}

const surfaceSnapshotSchema = z.strictObject({
  version: z.literal(2),
  ownerScope: signatureBindingSchema,
  revision: geometryRevisionSchema,
  stones: z.array(customPlacementSchema).max(placementLimit),
  engravings: surfaceEngravingList,
  choices: surfaceChoicesSchema.optional(),
}).refine(({ ownerScope, revision, stones, engravings }) =>
  ownsSurfaceArtwork(engravings, ownerScope) && matchesSurfacePlacements(revision, stones, engravings))
  .refine((snapshot) => withinGeometryBudget(JSON.stringify(snapshot)));
export type SurfacePlacementSnapshot = z.infer<typeof surfaceSnapshotSchema>;

export function serializeSurfacePlacements(snapshot: SurfacePlacementSnapshot) {
  const parsed = surfaceSnapshotSchema.parse(snapshot);
  return JSON.stringify({ ...parsed, engravings: parsed.engravings.map(({ previewText: _privateText, ...mark }) => {
    void _privateText;
    return mark;
  }) });
}

/** Legacy snapshots inherit ownership from the authenticated draft that supplied them. */
export function readSurfacePlacements(raw: string, scope: Pick<SurfacePlacementSnapshot, "ownerScope" | "revision">) {
  if (!withinGeometryBudget(raw)) return;
  try {
    const input: unknown = JSON.parse(raw);
    const legacy = legacyPlacementSnapshotSchema.safeParse(input).data;
    const current = surfaceSnapshotSchema.safeParse(legacy ? {
      version: 2, ownerScope: scope.ownerScope, revision: legacy.revision, stones: legacy.placements, engravings: [],
    } : input).data;
    return current && current.ownerScope === scope.ownerScope && sameGeometry(current.revision, scope.revision) ? current : undefined;
  } catch { return undefined; }
}

const surfaceEditSchema = z.strictObject({
  id: z.uuid(), before: surfaceSnapshotSchema, after: surfaceSnapshotSchema,
}).refine(({ before, after }) =>
  before.ownerScope === after.ownerScope && sameGeometry(before.revision, after.revision));
export type SurfaceEdit = z.infer<typeof surfaceEditSchema>;

/** Only undo the head edit for the current geometry. Geometry is revalidated before display. */
export function undoSurfaceEdit(current: SurfacePlacementSnapshot, edit: SurfaceEdit) {
  const head = surfaceSnapshotSchema.safeParse(current).data;
  const operation = surfaceEditSchema.safeParse(edit).data;
  if (!head || !operation || head.ownerScope !== operation.after.ownerScope ||
      !sameGeometry(head.revision, operation.after.revision) || JSON.stringify(head) !== JSON.stringify(operation.after)) return;
  // Undo can change preview choices, but it cannot restore a removed protected reference.
  const preserved = head.engravings.filter(({ artwork }) => artwork.kind === "source-preview");
  const previous = operation.before.engravings.filter(({ artwork }) => artwork.kind === "source-preview");
  if (JSON.stringify(preserved) !== JSON.stringify(previous)) return;
  return operation.before;
}

type SourcePolicy = {
  scope: SignatureScope;
  stage: "shopping" | "post-deposit";
  allowSoundwaveDeferral: boolean;
  fingerprintConsentScope?: string;
  soundwaveConsentScope?: string;
};

/** Readiness comes from the existing MF01 source evidence for the exact layout. */
export function surfaceEngravingReadiness(placement: SurfaceEngraving, intent: EngravingIntent, policy: SourcePolicy,
  verifiedLayout?: SurfaceEngraving) {
  const { artwork } = placement;
  const expected = surfaceEngravingSchema.safeParse(placement).data;
  const verified = surfaceEngravingSchema.safeParse(verifiedLayout).data;
  if (!expected || !verified || JSON.stringify(expected) !== JSON.stringify(verified) ||
      policy.scope.ringId !== placement.revision.designId || intent.service !== placement.service || intent.zoneId !== placement.zoneId ||
      intent.fontId !== placement.fontId || intent.styleId !== placement.styleId) return artwork.kind === "sample" ? "sample" : "needs-source";
  const readiness = engravingSourceReadiness({ state: "selected", services: [intent] }, placement.layoutRevision, policy);
  if (artwork.kind === "sample") return readiness.pendingAfterDeposit.includes(placement.service) ? "deferred" : "sample";
  const preview = intent.source?.preview;
  if (policy.scope.ownerScope !== artwork.ownerScope || !readiness.sourcesComplete ||
      preview?.ref !== artwork.ref || preview.version !== artwork.version ||
      preview.sourceRef !== artwork.source.ref || preview.sourceVersion !== artwork.source.version) return "needs-source";
  return "confirmed-source";
}
