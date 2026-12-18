import { z } from "zod";
import { atelierTopics, type AtelierBrief } from "./atelier-brief.ts";

export const atelierMessageLimit = 16;
const topic = z.enum(["engraving", "shape", "stone", "size", "style", "inspiration", "memory"]);
export const atelierAttachmentSchema = z.strictObject({ id: z.uuid(), name: z.string().max(160) });
const messageSchema = z.strictObject({ id: z.uuid(), text: z.string().trim().min(1).max(1200), topic: topic.optional(),
  size: z.string().max(32).optional(), placement: z.string().max(100).optional() });
const requestSchema = z.strictObject({ messageId: z.uuid(), source: z.literal("CUSTOMER_BRIEF") });
export const atelierCreativeSchema = z.strictObject({
  draft: z.string().max(1200), topic: topic.optional(), size: z.string().max(32).optional(),
  placement: z.string().max(100).optional(), attachments: z.array(atelierAttachmentSchema).max(3),
  messages: z.array(messageSchema).max(atelierMessageLimit), proposals: z.array(requestSchema).max(atelierMessageLimit).optional(),
  applied: z.array(z.uuid()).max(atelierMessageLimit),
  confirmedRevision: z.strictObject({ id: z.uuid(), confirmedAt: z.iso.datetime({ offset: true }) }).optional(),
}).refine(({ messages, proposals, applied, attachments }) => new Set(messages.map(({ id }) => id)).size === messages.length &&
  new Set(attachments.map(({ id }) => id)).size === attachments.length && new Set(applied).size === applied.length &&
  (!proposals || (new Set(proposals.map(({ messageId }) => messageId)).size === proposals.length &&
    proposals.every(({ messageId }) => messages.some(({ id }) => id === messageId)))) &&
  applied.every((id) => proposals ? proposals.some(({ messageId }) => id === messageId) : messages.some((message) => message.id === id)));

export type AtelierCreativeState = z.infer<typeof atelierCreativeSchema>;
export type AtelierAttachment = z.infer<typeof atelierAttachmentSchema>;
export type AtelierTopic = z.infer<typeof topic>;
export type AtelierMessage = z.infer<typeof messageSchema>;
export const creativeTopics = { ...atelierTopics, style: "Style", inspiration: "Inspiration", memory: "Meaningful memory" };
export const emptyCreative: AtelierCreativeState = { draft: "", attachments: [], messages: [], proposals: [], applied: [] };

export function recoverLegacyCreative(brief?: AtelierBrief): AtelierCreativeState {
  return brief ? { ...emptyCreative, draft: brief.prompt, topic: brief.topic, size: brief.customSize } : emptyCreative;
}

export function hasCreativeWork(state?: AtelierCreativeState) {
  return Boolean(state && (state.draft.trim() || state.size || state.placement || state.attachments.length || state.messages.length || state.confirmedRevision));
}

export function creativeRequests(state: AtelierCreativeState) {
  const proposals = state.proposals ? state.messages.filter(({ id }) => state.proposals?.some(({ messageId }) => messageId === id)) : state.messages;
  return {
    applied: proposals.filter(({ id }) => state.applied.includes(id)),
    pending: proposals.filter(({ id }) => !state.applied.includes(id)),
  };
}

export function recordAtelierMessage(state: AtelierCreativeState, id: string): AtelierCreativeState {
  const text = state.draft.trim() || (state.topic === "size" && state.size ? `Requested size: ${state.size}` : "");
  if (!text || state.messages.length >= atelierMessageLimit || state.messages.some((message) => message.id === id)) return state;
  const proposals = state.proposals ?? state.messages.map((message) => ({ messageId: message.id, source: "CUSTOMER_BRIEF" as const }));
  return { ...state, draft: "", size: undefined, placement: undefined, topic: undefined,
    proposals: [...proposals, { messageId: id, source: "CUSTOMER_BRIEF" }],
    messages: [...state.messages, { id, text, topic: state.topic,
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
