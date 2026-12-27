import { z } from "zod";
import type { CartDesignSeed, DesignStone } from "./cart-design.ts";
import { certifiedPricePair, distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneLimit } from "./gemstone-selection.ts";
import { publicRingPackageSchema, storefrontTemplateCodeSchema } from "./public-catalog.ts";
import { studioChapterSchema, type StudioRing } from "./studio-retail.ts";
import { studioSizeInputPattern, studioSizeNumber } from "./studio-size.ts";
import { atelierBriefSchema } from "./atelier-brief.ts";
import { atelierCreativeSchema, hasCreativeWork } from "./atelier-creative-state.ts";
import { presetHandoffId, savedPresetDesignId } from "./preset-studio-handoff.ts";
import { surfaceEngravingSchema } from "../design-geometry/surface-placements.ts";

export const studioDraftLifetime = 7 * 24 * 60 * 60 * 1000;
export const studioDraftStep = z.enum(["shape", "material", "gemstone", "size", "package", "ready"]);
const styleCode = z.string().regex(/^[A-Z][A-Z0-9_-]{0,31}$/);
const exactId = z.uuid();
export const initialRingId = "initial-ring";
const ringId = z.union([z.literal(initialRingId), exactId]);
const ownerKey = z.string().regex(/^(guest|account-[a-f0-9]{64})$/);
const template = { templateId: exactId, templateCode: storefrontTemplateCodeSchema, chapter: studioChapterSchema.optional() };
const configuration = z.strictObject({
  variantId: z.union([exactId, z.literal("")]),
  size: z.string().max(32).regex(studioSizeInputPattern),
  package: publicRingPackageSchema.optional(),
  stones: z.array(gemstoneChoiceSchema.refine(certifiedPricePair)).max(gemstoneLimit).refine(distinctGemstoneChoices),
  includeMemory: z.boolean(),
  includeCare: z.boolean(),
  styles: z.strictObject({ fingerprint: styleCode.optional(), soundwave: styleCode.optional() }),
  signaturePreferences: z.strictObject({
    fingerprint: surfaceEngravingSchema.shape.fingerprintPreference,
    soundwave: z.literal("after-deposit").optional(),
  }).optional(),
  textEngraving: z.strictObject({ text: z.string().trim().min(1).max(160), font: z.enum(["serif", "sans"]) }).optional(),
  review: z.strictObject({ version: z.literal(1), stonesUnverified: z.literal(true).optional(), sizeUnverified: z.literal(true).optional(),
    certificates: z.array(z.int().min(0).max(99_999_999)).max(gemstoneLimit).refine((slots) => new Set(slots).size === slots.length) }).optional(),
}).refine(({ review, stones }) => !review || review.certificates.every((slot) =>
  stones.some(({ slotNumber, certifiedGemstoneId }) => slot === slotNumber && certifiedGemstoneId)));
const draftRing = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("design"), id: ringId, ...template, configuration, keepsakeDesignId: z.uuid().optional(),
    step: studioDraftStep, checkCart: z.boolean().optional() }),
  z.strictObject({ kind: z.literal("cart"), id: ringId, templateId: exactId.optional(), keepsakeDesignId: z.uuid().optional(),
    templateCode: storefrontTemplateCodeSchema.optional(), chapter: studioChapterSchema.optional(), draftId: exactId,
    configuration: configuration.optional() }).refine((ring) => !ring.configuration || Boolean(ring.templateId && ring.templateCode)),
]);
export const studioWorkspace = z.strictObject({
  templateId: exactId,
  title: z.string().trim().min(1).max(160).optional(),
  mode: z.enum(["configure", "customize"]).optional(),
  creativeBrief: atelierBriefSchema.optional(),
  creativeByRing: z.record(ringId, atelierCreativeSchema).optional(),
  editing: z.strictObject({ draftId: exactId, revision: z.iso.datetime({ offset: true }) }).optional(),
  confirmedHandoff: z.partialRecord(z.enum(["material", "size", "gemstone", "package"]), z.string().max(8500)).optional(),
  active: ringId,
  rings: z.array(draftRing).min(1).max(2),
}).refine(({ active, rings, editing, templateId, creativeByRing }) =>
  rings.some(({ id }) => id === active) && new Set(rings.map(({ id }) => id)).size === rings.length &&
  new Set(rings.flatMap(({ keepsakeDesignId }) => keepsakeDesignId ? [keepsakeDesignId] : [])).size === rings.filter(({ keepsakeDesignId }) => keepsakeDesignId).length &&
  Object.keys(creativeByRing ?? {}).every((key) => rings.some(({ id }) => id === key)) &&
  (!editing || (rings.length === 1 && rings[0].kind === "design" && rings[0].templateId === templateId)));
const recordSchema = z.strictObject({
  version: z.literal(1), owner: ownerKey, updatedAt: z.int().positive(),
  createdAt: z.int().positive().optional(), savedAt: z.int().positive().optional(), workspace: studioWorkspace,
});

export type StudioConfigurationSnapshot = z.infer<typeof configuration>;
export type StudioDraftRing = z.infer<typeof draftRing>;
export type StudioDraftWorkspace = z.infer<typeof studioWorkspace>;
export type StudioDraftRecord = z.infer<typeof recordSchema>;
export type StudioDraftScope = { owner: string; templateId: string; draftId?: string; handoff?: string; savedId?: string };
type RestoredCertifiedStone = { kind: "certified"; id: string; optionId: string; slotNumber: number;
  priceVersionId: string; price?: undefined; certificate?: undefined; provider?: undefined };
export type StudioDesignStone = DesignStone | RestoredCertifiedStone;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function studioDraftKey(scope: StudioDraftScope) {
  return `memora:studio-draft:${scope.owner}:${scope.templateId}${scope.draftId ? `:${scope.draftId}` :
    scope.savedId ? `:saved:${scope.savedId}` : scope.handoff ? `:preset:${scope.handoff}` : ""}`;
}

export function savedPresetScope(owner: string, templateId: string, design: string): StudioDraftScope {
  return { owner, templateId, ...(presetHandoffId.test(design) ? { handoff: design }
    : design !== "default" ? { savedId: design } : {}) };
}

export function listSavedPresetDesigns(storage: Storage, owner: string, now = Date.now()) {
  const prefix = `memora:studio-draft:${owner}:`;
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).flatMap((key) => {
    if (!key?.startsWith(prefix)) return [];
    const [templateId, kind, value] = key.slice(prefix.length).split(":");
    if (!exactId.safeParse(templateId).success) return [];
    const design = kind === "preset" || kind === "saved" ? savedPresetDesignId(value)
      : kind === undefined ? "default" : undefined;
    if (!design) return [];
    const scope = savedPresetScope(owner, templateId, design);
    if (studioDraftKey(scope) !== key) return [];
    const result = readStudioDraft(storage, scope, now);
    return "record" in result && result.record ? [{ design, scope, record: result.record }] : [];
  });
}

export function deleteSavedPresetDesign(storage: Storage, scope: StudioDraftScope, updatedAt: number, now = Date.now()) {
  const current = readStudioDraft(storage, scope, now);
  if (!("record" in current) || current.record?.updatedAt !== updatedAt) return false;
  storage.removeItem(studioDraftKey(scope));
  return true;
}

const latestPresetKey = ({ owner, templateId }: StudioDraftScope) => `memora:studio-draft-current:${owner}:${templateId}`;

export function readPreviousStudioDraft(storage: StorageAccess, scope: StudioDraftScope, now = Date.now()) {
  if (!scope.handoff || scope.draftId) return;
  const latest = storage.getItem(latestPresetKey(scope));
  if (latest && latest !== scope.handoff && presetHandoffId.test(latest)) {
    const previous = readStudioDraft(storage, { ...scope, handoff: latest }, now);
    if ("record" in previous && previous.record) return { record: previous.record, design: latest };
  }
  const legacy = readStudioDraft(storage, { ...scope, handoff: undefined }, now);
  if ("record" in legacy && legacy.record) return { record: legacy.record, design: "default" };
}

export function readStudioDraft(storage: StorageAccess, scope: StudioDraftScope, now = Date.now()) {
  const key = studioDraftKey(scope);
  try {
    const raw = storage.getItem(key);
    if (!raw) return { state: "ready" as const };
    let data: unknown;
    try { data = JSON.parse(raw); } catch { data = null; }
    const record = recordSchema.safeParse(data).data;
    if (record && record.owner === scope.owner && record.workspace.templateId === scope.templateId &&
        record.workspace.editing?.draftId === scope.draftId && record.updatedAt <= now &&
        (record.savedAt !== undefined || now - record.updatedAt < studioDraftLifetime)) return { state: "ready" as const, record };
    return { state: "ready" as const };
  } catch {
    return { state: "unavailable" as const };
  }
}

export function writeStudioDraft(storage: StorageAccess, scope: StudioDraftScope, workspace: StudioDraftWorkspace | undefined,
  now = Date.now(), keepSavedRings = false, explicitlySaved = false) {
  try {
    const key = studioDraftKey(scope);
    const current = readStudioDraft(storage, scope, now);
    if (current.state === "unavailable") return false;
    const previous = current.record;
    const savedAt = explicitlySaved ? now : previous?.savedAt;
    if (!workspace || (!keepSavedRings && !savedAt && workspace.rings.every(({ kind, keepsakeDesignId }) => kind === "cart" && !keepsakeDesignId) &&
        !workspace.creativeBrief && !Object.values(workspace.creativeByRing ?? {}).some(hasCreativeWork))) {
      storage.removeItem(key);
    } else {
      const record = recordSchema.parse({ version: 1, owner: scope.owner, workspace, updatedAt: now,
        createdAt: previous?.createdAt ?? previous?.updatedAt ?? now, savedAt });
      if (record.workspace.templateId !== scope.templateId || record.workspace.editing?.draftId !== scope.draftId) return false;
      storage.setItem(key, JSON.stringify(record));
      if (scope.handoff && !scope.draftId) {
        try { storage.setItem(latestPresetKey(scope), scope.handoff); } catch { /* The draft itself is saved. */ }
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function seedStudioStones(seed?: CartDesignSeed): DesignStone[] {
  return seed?.gemstones ?? (seed?.certified ? [{ kind: "certified", ...seed.certified }] :
    seed?.standard ? [{ kind: "standard", ...seed.standard }] : []);
}

export function initialStudioStones(ring: StudioRing, seed?: CartDesignSeed): StudioDesignStone[] {
  if (seed) return seedStudioStones(seed);
  return restoredStudioStones(ring.defaultStones ?? []);
}

export function restoredStudioStones(stones: StudioConfigurationSnapshot["stones"]): StudioDesignStone[] {
  return stones.map(({ optionId, slotNumber, certifiedGemstoneId, priceVersionId }) => certifiedGemstoneId && priceVersionId
    ? { kind: "certified", id: certifiedGemstoneId, optionId, slotNumber, priceVersionId } : { kind: "standard", optionId, slotNumber });
}

export function studioStoneChoices(stones: readonly StudioDesignStone[]) {
  return stones.map((stone) => ({
    optionId: stone.optionId, slotNumber: stone.slotNumber,
    ...(stone.kind === "certified" && { certifiedGemstoneId: stone.id, priceVersionId: stone.priceVersionId }),
  }));
}

export function initialStudioConfiguration(ring: StudioRing, seed?: CartDesignSeed): StudioConfigurationSnapshot {
  const variant = ring.defaultVariantId === undefined ? ring.variants[0] : ring.variants.find(({ id }) => id === ring.defaultVariantId);
  const pack = seed?.personalizationPackage ?? (ring.defaultPackage === null ? undefined
    : ring.defaultPackage ?? (ring.packages.includes("NONE") ? "NONE" : ring.packages[0]));
  const review = ring.initialReview;
  return {
    variantId: seed?.variantId ?? variant?.id ?? "", size: String(seed?.targetSize ?? (ring.defaultSize === null ? "" : ring.defaultSize ?? variant?.standardSize ?? "")),
    package: pack,
    stones: studioStoneChoices(initialStudioStones(ring, seed)),
    includeMemory: seed?.memoryEnabled ?? Boolean(ring.defaultMemory && (pack ? pack !== "NONE" : ring.defaultPackage === null)),
    includeCare: seed?.carePlan ?? false, styles: {},
    ...(review && !seed && (review.certificates.length || review.stonesUnverified || review.sizeUnverified) && {
      review: { version: 1 as const, certificates: review.certificates, stonesUnverified: review.stonesUnverified, sizeUnverified: review.sizeUnverified },
    }),
  };
}

export function studioConfigurationKey(snapshot: StudioConfigurationSnapshot, commerce = false) {
  const { size, stones, styles, ...choices } = snapshot;
  const normalized = stones.map(({ slotNumber, optionId, certifiedGemstoneId, priceVersionId }) =>
    [slotNumber, optionId, certifiedGemstoneId, commerce ? undefined : priceVersionId]).sort(([a], [b]) => Number(a) - Number(b));
  const memory = commerce && choices.package === "NONE" ? false : choices.includeMemory;
  const number = studioSizeNumber(size);
  return JSON.stringify([choices.variantId, commerce && Number.isFinite(number) ? number : size, choices.package, memory,
    choices.includeCare, normalized, commerce ? undefined : [styles.fingerprint, styles.soundwave, choices.review, choices.textEngraving,
      Boolean(choices.signaturePreferences?.fingerprint), choices.signaturePreferences?.fingerprint?.hand,
      choices.signaturePreferences?.fingerprint?.finger, choices.signaturePreferences?.soundwave]]);
}

export function studioWorkspaceKey(workspace: StudioDraftWorkspace) {
  return JSON.stringify([workspace.title ?? null, workspace.editing ?? null, workspace.confirmedHandoff ?? null, workspace.creativeByRing ?? workspace.creativeBrief ?? null,
    workspace.active, workspace.mode, workspace.rings.map((ring) => ring.kind === "cart"
      ? [ring.id, ring.draftId, ring.keepsakeDesignId, ring.configuration && studioConfigurationKey(ring.configuration)] :
        [ring.id, ring.templateId, ring.step, ring.keepsakeDesignId, Boolean(ring.checkCart), studioConfigurationKey(ring.configuration)])]);
}

export function hasStudioChanges(workspace: StudioDraftWorkspace, initialRing: StudioRing, seed?: CartDesignSeed, commerce = false,
  baseline = initialStudioConfiguration(initialRing, seed)) {
  const [first] = workspace.rings;
  if (workspace.rings.every(({ kind }) => kind === "cart")) return false;
  return workspace.rings.length !== 1 || first.id !== initialRingId || first.templateId !== initialRing.templateId ||
    (first.kind === "design" && studioConfigurationKey(first.configuration, commerce) !==
      studioConfigurationKey(baseline, commerce));
}
