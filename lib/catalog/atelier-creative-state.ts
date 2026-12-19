import { z } from "zod";
import { atelierTopics, type AtelierBrief } from "./atelier-brief.ts";

export const atelierMessageLimit = 16;
const topic = z.enum(["engraving", "shape", "stone", "size", "style", "inspiration", "memory", "other"]);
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
}).refine((message) => Boolean(message.text || message.attachments?.length || message.inspiration?.length));
const requestSchema = z.strictObject({ messageId: z.uuid(), source: z.literal("CUSTOMER_BRIEF") });
export const atelierCreativeSchema = z.strictObject({
  draft: z.string().max(1200), topic: topic.optional(), size: z.string().max(32).optional(),
  placement: z.string().max(100).optional(), attachments, inspiration: inspiration.optional(),
  messages: z.array(messageSchema).max(atelierMessageLimit), proposals: z.array(requestSchema).max(atelierMessageLimit).optional(),
  applied: z.array(z.uuid()).max(atelierMessageLimit),
  confirmedRevision: z.strictObject({ id: z.uuid(), confirmedAt: z.iso.datetime({ offset: true }) }).optional(),
}).refine(({ messages, proposals, applied }) => new Set(messages.map(({ id }) => id)).size === messages.length &&
  new Set(applied).size === applied.length &&
  (!proposals || (new Set(proposals.map(({ messageId }) => messageId)).size === proposals.length &&
    proposals.every(({ messageId }) => messages.some(({ id }) => id === messageId)))) &&
  applied.every((id) => proposals ? proposals.some(({ messageId }) => id === messageId) : messages.some((message) => message.id === id)));

export type AtelierCreativeState = z.infer<typeof atelierCreativeSchema>;
export type AtelierAttachment = z.infer<typeof atelierAttachmentSchema>;
export type AtelierTopic = z.infer<typeof topic>;
export type AtelierInspirationId = z.infer<typeof inspirationId>;
export type AtelierMessage = z.infer<typeof messageSchema>;
export const creativeTopics = { ...atelierTopics, style: "Style", inspiration: "Inspiration", memory: "Meaningful memory", other: "Your note" };
export const emptyCreative: AtelierCreativeState = { draft: "", attachments: [], messages: [], proposals: [], applied: [] };

export function recoverLegacyCreative(brief?: AtelierBrief): AtelierCreativeState {
  return brief ? { ...emptyCreative, draft: brief.prompt, topic: brief.topic, size: brief.customSize } : emptyCreative;
}

export function hasCreativeWork(state?: AtelierCreativeState) {
  return Boolean(state && (state.draft.trim() || state.size || state.placement || state.attachments.length || state.inspiration?.length || state.messages.length || state.confirmedRevision));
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

export function recordAtelierMessage(state: AtelierCreativeState, id: string, preset?: { id: string; photos: readonly string[] }): AtelierCreativeState {
  const text = state.draft.trim() || (state.topic === "size" && state.size ? `Requested size: ${state.size}` : "");
  if ((!text && !state.attachments.length && !state.inspiration?.length) || state.messages.length >= atelierMessageLimit ||
      state.messages.some((message) => message.id === id)) return state;
  const proposals = state.proposals ?? state.messages.map((message) => ({ messageId: message.id, source: "CUSTOMER_BRIEF" as const }));
  return { ...state, draft: "", size: undefined, placement: undefined, topic: undefined,
    attachments: [], inspiration: undefined,
    proposals: text ? [...proposals, { messageId: id, source: "CUSTOMER_BRIEF" }] : proposals,
    messages: [...state.messages, { id, text, topic: state.topic, presetTemplateId: preset?.id,
      presetReferences: preset?.photos.length ? preset.photos.slice(0, 3) : undefined,
      attachments: state.attachments.length ? [...state.attachments] : undefined,
      inspiration: state.inspiration?.length ? [...state.inspiration] : undefined,
      size: state.topic === "size" ? state.size : undefined, placement: state.topic === "engraving" ? state.placement : undefined }] };
}

export function setAtelierRequestApplied(state: AtelierCreativeState, id: string, apply: boolean): AtelierCreativeState {
  if (!(state.proposals ? state.proposals.some(({ messageId }) => messageId === id) : state.messages.some((message) => message.id === id))) return state;
  return { ...state, applied: apply ? [...new Set([...state.applied, id])] : state.applied.filter((request) => request !== id) };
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
