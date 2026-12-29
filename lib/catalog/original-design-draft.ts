import { z } from "zod";
import { designFingerprint } from "./studio-checkpoint.ts";
import { atelierBriefSchema } from "./atelier-brief.ts";
import { atelierCreativeSchema, atelierMessageLimit, atelierPreferencesSchema, hasCreativeWork, recoverLegacyCreative } from "./atelier-creative-state.ts";
import { studioDraftLifetime } from "./studio-draft.ts";
import { originalPreviewSchema } from "./original-design-preview.ts";
import { migrateOriginalEngravingText, shapeSessionSchema } from "./original-shape-session.ts";
import { ownsSurfaceArtwork } from "../design-geometry/surface-placements.ts";

export const originalDesignId = z.uuid();
export const untitledOriginalDesign = "Untitled original design";
export const originalDesignTitleLimit = 90;
const ownerId = z.string().regex(/^account-[a-f0-9]{64}$/);
const originalDraft = z.strictObject({
  title: z.string().max(originalDesignTitleLimit),
  material: z.string().max(90),
  gemstone: z.string().max(90),
  profile: z.string().max(90),
  brief: atelierBriefSchema,
  creative: atelierCreativeSchema.optional(),
  size: z.string().max(32).optional(),
  finish: z.string().max(90).optional(),
  personalization: z.string().max(90).optional(),
  exploratory: z.boolean().optional(),
  previews: originalPreviewSchema.optional(),
  shapeSession: shapeSessionSchema.optional(),
  refinement: z.strictObject({ parentId: z.uuid(), from: z.int().min(0).max(atelierMessageLimit), preferences: atelierPreferencesSchema.optional() }).optional(),
});
const originalRecord = z.strictObject({
  version: z.literal(1), origin: z.literal("CREATE_FROM_SCRATCH"), id: originalDesignId,
  owner: ownerId, updatedAt: z.int().positive(), createdAt: z.int().positive().optional(), savedAt: z.int().positive().optional(), draft: originalDraft,
}).refine(({ id, owner, draft }) => (!draft.previews || draft.previews.revisions.every(({ designId }) => designId === id)) &&
  (!draft.refinement || draft.refinement.parentId === draft.previews?.selectedId) &&
  (!draft.shapeSession || draft.shapeSession.attempts.every(({ designId }) => designId === id) &&
    Object.values(draft.shapeSession.configurations).every(({ engravingPlacements = [] }) =>
      ownsSurfaceArtwork(engravingPlacements, owner) &&
      engravingPlacements.every(({ service, artwork }) => service !== "FINGERPRINT" || artwork.kind === "sample"))));
export type OriginalDesignDraft = z.infer<typeof originalDraft>;

function recoverPrivateContent(draft: OriginalDesignDraft): OriginalDesignDraft {
  return draft.shapeSession ? { ...draft, shapeSession: migrateOriginalEngravingText(draft.shapeSession) } : draft;
}

export function originalDraftSnapshotKey(draft?: OriginalDesignDraft) {
  return draft ? JSON.stringify(originalDraft.parse(recoverPrivateContent(draft))) : "";
}
type OriginalDesignRecord = z.infer<typeof originalRecord>;
const prefix = (owner: string) => `memora:studio-draft:${owner}:original:`;
export const originalDesignStorageKey = (owner: string, id: string) => prefix(owner) + id;

export function hasOriginalDesignWork(draft: OriginalDesignDraft) {
  const { brief, creative, exploratory, previews, refinement, shapeSession, ...preferences } = draft;
  void refinement;
  return Boolean(exploratory || previews?.revisions.length || shapeSession?.attempts.length || shapeSession?.review || shapeSession?.localBriefSaved) || Object.values(preferences).some((value) => value?.trim()) ||
    hasCreativeWork(creative ?? recoverLegacyCreative(brief));
}

export function originalDesignWorkKey(draft: OriginalDesignDraft) {
  const { brief, creative, exploratory, previews, refinement, shapeSession, ...preferences } = draft;
  const state = creative ?? recoverLegacyCreative(brief);
  const fields = Object.entries(preferences).filter(([, value]) => value?.trim()).sort(([a], [b]) => a.localeCompare(b));
  const { topic, ...work } = state;
  void topic;
  return designFingerprint([fields, hasCreativeWork(state) ? work : null, exploratory || null, previews ?? null, refinement ?? null,
    shapeSession && { ...shapeSession, review: shapeSession.review && { ...shapeSession.review, open: undefined } }]);
}

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function readOriginalDesign(storage: DraftStorage, owner: string, id: string, now = Date.now()) {
  const key = originalDesignStorageKey(owner, id);
  const raw = storage.getItem(key);
  if (!raw) return;
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return; }
  const result = originalRecord.safeParse(data).data;
  if (result?.owner !== owner || result.id !== id || result.updatedAt > now) return;
  // Earlier versions recorded a deliberate Save Brief only in the shape session.
  const savedAt = result.savedAt ?? (result.draft.shapeSession?.localBriefSaved ? result.updatedAt : undefined);
  if (savedAt === undefined && now - result.updatedAt >= studioDraftLifetime) return;
  return { ...result, savedAt, draft: recoverPrivateContent(result.draft) };
}

export function saveOriginalDesign(storage: DraftStorage, owner: string, id: string, draft: OriginalDesignDraft, now = Date.now(), explicitlySaved = false) {
  const previous = readOriginalDesign(storage, owner, id, now);
  const record = originalRecord.parse({ version: 1, origin: "CREATE_FROM_SCRATCH", id, owner, updatedAt: now,
    createdAt: previous?.createdAt ?? previous?.updatedAt ?? now, savedAt: explicitlySaved ? now : previous?.savedAt,
    draft: recoverPrivateContent(draft) });
  const key = originalDesignStorageKey(owner, id);
  if (record.savedAt || hasOriginalDesignWork(draft)) storage.setItem(key, JSON.stringify(record));
  else storage.removeItem(key);
}

export function listOriginalDesigns(storage: Storage, owner: string) {
  const result: OriginalDesignRecord[] = [];
  const ownerPrefix = prefix(owner);
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(ownerPrefix)) continue;
    const record = readOriginalDesign(storage, owner, key.slice(ownerPrefix.length));
    if (record && (record.savedAt || hasOriginalDesignWork(record.draft))) result.push(record);
  }
  return result.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteOriginalDesign(storage: Storage, owner: string, id: string, updatedAt: number) {
  if (readOriginalDesign(storage, owner, id)?.updatedAt !== updatedAt) return false;
  storage.removeItem(prefix(owner) + id);
  return true;
}

export function originalDesignDisplayTitle(draft: OriginalDesignDraft) {
  if (draft.title.trim()) return draft.title.trim();
  const note = draft.creative?.draft.trim() || draft.creative?.messages.find(({ text }) => text.trim())?.text || draft.brief.prompt;
  const excerpt = Array.from(note.trim().replace(/\s+/g, " "));
  return excerpt.length > 64 ? `${excerpt.slice(0, 64).join("").trimEnd()}…` : excerpt.join("") || untitledOriginalDesign;
}
