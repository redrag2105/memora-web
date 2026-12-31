import { z } from "zod";
import { atelierTopics, type AtelierBrief } from "./atelier-brief.ts";

export const atelierMessageLimit = 16;
const topic = z.enum(["engraving", "shape", "stone", "size", "style", "inspiration", "memory", "material", "motif", "other"]);
const preferenceKey = z.enum(["motif", "style", "material", "stone", "size", "engraving", "memory", "finish"]);
const preference = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("confirmed"), value: z.string().trim().min(1).max(180) }),
  z.strictObject({ status: z.literal("undecided") }),
]);
export const atelierPreferencesSchema = z.partialRecord(preferenceKey, preference);
export const atelierAttachmentSchema = z.strictObject({ id: z.uuid(), name: z.string().max(160) });
export const atelierInspiration = {
  "soft-curves": { name: "Soft curves", image: "rose-bypass" },
  "sculptural-signet": { name: "Sculptural signet", image: "yellow-signet" },
  "quiet-geometry": { name: "Quiet geometry", image: "white-bar" },
} as const;
const inspirationId = z.enum(["soft-curves", "sculptural-signet", "quiet-geometry"]);
const inspiration = z.array(inspirationId).max(3).refine((ids) => new Set(ids).size === ids.length);
const attachments = z.array(atelierAttachmentSchema).max(3).refine((items) => new Set(items.map(({ id }) => id)).size === items.length);
const messageSchema = z.strictObject({ id: z.uuid(), text: z.string().trim().max(1200), topic: topic.optional(),
  size: z.string().max(32).optional(), placement: z.string().max(100).optional(),
  attachments: attachments.optional(), inspiration: inspiration.optional(), presetTemplateId: z.uuid().optional(),
  presetReferences: z.array(z.url()).max(3).optional(),
  presetRevision: z.string().min(1).max(4096).optional(),
  presetChange: z.strictObject({ scope: z.enum(["material", "gemstone", "size", "package"]), variantId: z.uuid().optional() }).optional(),
}).refine((message) => Boolean(message.text || message.attachments?.length || message.inspiration?.length));
const requestSchema = z.strictObject({ messageId: z.uuid(), source: z.literal("CUSTOMER_BRIEF") });
export const atelierCreativeSchema = z.strictObject({
  draft: z.string().max(1200), topic: topic.optional(), size: z.string().max(32).optional(),
  placement: z.string().max(100).optional(), attachments, inspiration: inspiration.optional(),
  messages: z.array(messageSchema).max(atelierMessageLimit), proposals: z.array(requestSchema).max(atelierMessageLimit).optional(),
  applied: z.array(z.uuid()).max(atelierMessageLimit),
  confirmedRevision: z.strictObject({ id: z.uuid(), confirmedAt: z.iso.datetime({ offset: true }), prompt: z.string().trim().min(1).max(1200).optional() }).optional(),
  preferences: atelierPreferencesSchema.optional(),
  preferenceDrafts: z.partialRecord(preferenceKey, z.string().max(180)).optional(),
  retainedPreset: z.array(z.uuid()).max(atelierMessageLimit).optional(),
}).refine(({ messages, proposals, applied, retainedPreset }) => new Set(messages.map(({ id }) => id)).size === messages.length &&
  new Set(applied).size === applied.length &&
  (!retainedPreset || (new Set(retainedPreset).size === retainedPreset.length &&
    retainedPreset.every((id) => messages.some((message) => message.id === id)))) &&
  (!proposals || (new Set(proposals.map(({ messageId }) => messageId)).size === proposals.length &&
    proposals.every(({ messageId }) => messages.some(({ id }) => id === messageId)))) &&
  applied.every((id) => proposals ? proposals.some(({ messageId }) => id === messageId) : messages.some((message) => message.id === id)));

export type AtelierCreativeState = z.infer<typeof atelierCreativeSchema>;
export type AtelierAttachment = z.infer<typeof atelierAttachmentSchema>;
export type AtelierTopic = z.infer<typeof topic>;
export type AtelierInspirationId = z.infer<typeof inspirationId>;
export type AtelierMessage = z.infer<typeof messageSchema>;
export type AtelierPreferenceKey = z.infer<typeof preferenceKey>;
export type AtelierPreference = z.infer<typeof preference>;
export const creativeTopics = { ...atelierTopics, style: "Style", inspiration: "Inspiration", memory: "Personal meaning", material: "Metal preference",
  motif: "Motif", other: "Your note" };
export const emptyCreative: AtelierCreativeState = { draft: "", attachments: [], messages: [], proposals: [], applied: [] };

export function recoverLegacyCreative(brief?: AtelierBrief): AtelierCreativeState {
  return brief ? { ...emptyCreative, draft: brief.prompt, topic: brief.topic, size: brief.customSize } : emptyCreative;
}

export function hasCreativeWork(state?: AtelierCreativeState) {
  return Boolean(state && (state.draft.trim() || state.size || state.placement || state.attachments.length || state.inspiration?.length ||
    state.messages.length || state.confirmedRevision || Object.keys(state.preferences ?? {}).length ||
    Object.values(state.preferenceDrafts ?? {}).some((value) => value?.trim())));
}

export function setAtelierPreference(state: AtelierCreativeState, key: AtelierPreferenceKey, value: AtelierPreference): AtelierCreativeState {
  return { ...setAtelierPreferenceDraft(state, key, ""), confirmedRevision: undefined, preferences: { ...state.preferences, [key]: value } };
}

export function setAtelierPreferenceDraft(state: AtelierCreativeState, key: AtelierPreferenceKey, value: string): AtelierCreativeState {
  const drafts = { ...state.preferenceDrafts };
  if (value) drafts[key] = value;
  else delete drafts[key];
  return { ...state, preferenceDrafts: Object.keys(drafts).length ? drafts : undefined };
}

export function removeAtelierReference(state: AtelierCreativeState, referenceId: string): AtelierCreativeState {
  const keep = ({ id }: AtelierAttachment) => id !== referenceId;
  const messages = state.messages.map((message) => ({ ...message, attachments: message.attachments?.filter(keep) }))
    .filter((message) => message.text || message.attachments?.length || message.inspiration?.length);
  const retained = new Set(messages.map(({ id }) => id));
  return { ...state, attachments: state.attachments.filter(keep), messages,
    proposals: state.proposals?.filter(({ messageId }) => retained.has(messageId)),
    applied: state.applied.filter((id) => retained.has(id)),
    retainedPreset: state.retainedPreset?.filter((id) => retained.has(id)) };
}

export function changeAtelierTopic(state: AtelierCreativeState, next: AtelierTopic): AtelierCreativeState {
  return state.topic === next ? state : { ...state, topic: next, size: undefined, placement: undefined };
}

export function toggleAtelierInspiration(state: AtelierCreativeState, id: AtelierInspirationId): AtelierCreativeState {
  const selected = state.inspiration ?? [];
  return { ...state, inspiration: selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id] };
}

export function creativeRequests(state: AtelierCreativeState) {
  const proposals = state.proposals ? state.messages.filter(({ id }) => state.proposals?.some(({ messageId }) => messageId === id)) : state.messages;
  return {
    applied: proposals.filter(({ id }) => state.applied.includes(id)),
    pending: proposals.filter(({ id }) => !state.applied.includes(id)),
  };
}

export function presetDesignRequests(state: AtelierCreativeState) {
  const eligible = ({ topic, presetChange }: AtelierMessage) => Boolean(presetChange) || (topic !== "material" && topic !== "size");
  const { applied, pending } = creativeRequests(state);
  return { applied: applied.filter(eligible), pending: pending.filter((message) => eligible(message) && !state.retainedPreset?.includes(message.id)) };
}

export function recordAtelierMessage(state: AtelierCreativeState, id: string, preset?: {
  id: string; photos: readonly string[]; revision?: string; change?: AtelierMessage["presetChange"];
}): AtelierCreativeState {
  const text = state.draft.trim() || (state.topic === "size" && state.size ? `Requested size: ${state.size}` : "");
  if ((!text && !state.attachments.length && !state.inspiration?.length) || state.messages.length >= atelierMessageLimit ||
      state.messages.some((message) => message.id === id)) return state;
  const proposals = state.proposals ?? state.messages.map((message) => ({ messageId: message.id, source: "CUSTOMER_BRIEF" as const }));
  return { ...state, draft: "", size: undefined, placement: undefined, topic: undefined, confirmedRevision: undefined,
    attachments: [], inspiration: undefined,
    proposals: text ? [...proposals, { messageId: id, source: "CUSTOMER_BRIEF" }] : proposals,
    messages: [...state.messages, { id, text, topic: state.topic, presetTemplateId: preset?.id,
      presetReferences: preset?.photos.length ? preset.photos.slice(0, 3) : undefined,
      presetRevision: preset?.revision, presetChange: preset?.change,
      attachments: state.attachments.length ? [...state.attachments] : undefined,
      inspiration: state.inspiration?.length ? [...state.inspiration] : undefined,
      size: state.topic === "size" ? state.size : undefined, placement: state.topic === "engraving" ? state.placement : undefined }] };
}

export function setAtelierRequestApplied(state: AtelierCreativeState, id: string, apply: boolean): AtelierCreativeState {
  if (!(state.proposals ? state.proposals.some(({ messageId }) => messageId === id) : state.messages.some((message) => message.id === id))) return state;
  return { ...state, confirmedRevision: undefined,
    applied: apply ? [...new Set([...state.applied, id])] : state.applied.filter((request) => request !== id),
    retainedPreset: apply ? state.retainedPreset?.filter((request) => request !== id) : state.retainedPreset };
}

export function revisePresetRequest(state: AtelierCreativeState, id: string, text: string): AtelierCreativeState {
  const note = presetDesignRequests(state).applied.find((message) => message.id === id);
  const wording = text.trim();
  if (!note || !wording || wording.length > 1200 || wording === note.text) return state;
  return { ...state, confirmedRevision: undefined,
    messages: state.messages.map((message) => message.id === id
      ? { ...message, text: wording, ...(message.topic === "size" && { size: undefined }),
        ...(message.topic === "engraving" && { placement: undefined }) } : message) };
}

export function retainPresetRequests(state: AtelierCreativeState, ids: readonly string[]): AtelierCreativeState {
  const removed = state.applied.filter((id) => ids.includes(id));
  if (!removed.length) return state;
  return { ...state, confirmedRevision: undefined, applied: state.applied.filter((id) => !removed.includes(id)),
    retainedPreset: [...new Set([...state.retainedPreset ?? [], ...removed])] };
}

export function restoreCreativeByRing(workspace: {
  rings: readonly { id: string; kind: "design" | "cart" }[];
  creativeByRing?: Record<string, AtelierCreativeState>;
  creativeBrief?: AtelierBrief;
}, openingId: string): Record<string, AtelierCreativeState> {
  if (workspace.creativeByRing) return workspace.creativeByRing;
  return workspace.creativeBrief && workspace.rings.some(({ id }) => id === openingId)
    ? { [openingId]: recoverLegacyCreative(workspace.creativeBrief) } : {};
}
