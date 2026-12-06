import { z } from "zod";
import type { MemoryCard } from "./memory-cards.ts";

const title = z.string().max(400).refine((value) => [...value].length <= 200).optional();
const text = z.string().min(1).max(32_000).refine((value) => value.trim().length > 0);
const revision = z.string().regex(/^\d{1,20}$/);
const noteSchema = z.object({
  id: z.uuid(), title, text,
});
const editSchema = z.object({ snapshot: z.string().regex(/^[a-f0-9]{64}$/), noteId: z.uuid().optional() });
const maximumItems = 200;

export const memoryNotesSchema = z.object({
  cardId: z.uuid(), notes: z.array(noteSchema).max(maximumItems), expiresAt: z.int().positive().optional(), edit: editSchema.optional(),
});
export const memoryNoteEditInput = editSchema.extend({ cardId: z.uuid().transform((value) => value.toLowerCase()), title, text }).strict();
export type MemoryNote = z.infer<typeof noteSchema>;

const itemSchema = z.object({
  id: z.uuid(),
  memoryCardId: z.uuid(),
  contentType: z.enum(["TEXT", "IMAGE", "AUDIO", "VIDEO"]),
  status: z.enum(["ACTIVE", "HIDDEN"]),
  sortOrder: z.number().int().nonnegative().default(0),
  title: z.unknown(),
  textContent: z.unknown(),
  assetKey: z.unknown(),
  assetUrl: z.unknown(),
  layoutJson: z.unknown(),
});
const upstreamResponse = z.object({ data: z.object({
  cardId: z.uuid(), items: z.array(itemSchema).max(maximumItems).default([]), revision: revision.optional().catch(undefined),
}) });
const updateReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  revision, success: z.literal(true), items: z.array(itemSchema).length(1),
}) });

export function isEligibleForSavedNotes(card: MemoryCard) {
  return card.status === "ACTIVE" && !card.isLocked;
}

export function readMemoryContents(input: unknown, cardId: string) {
  const { data } = upstreamResponse.parse(input);
  if (data.cardId !== cardId || data.items.some((item) => item.memoryCardId !== cardId) ||
    new Set(data.items.map((item) => item.id)).size !== data.items.length) {
    throw new Error("Unexpected Memory contents");
  }
  const notes = data.items
    .filter((item) => item.contentType === "TEXT" && item.status === "ACTIVE")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({ id: item.id, title: item.title ?? undefined, text: item.textContent }));
  return { items: data.items, revision: data.revision, view: memoryNotesSchema.parse({ cardId, notes }) };
}

export function readMemoryNotes(input: unknown, cardId: string) {
  return readMemoryContents(input, cardId).view;
}

export function readSinglePlainNote(contents: ReturnType<typeof readMemoryContents>) {
  const [item] = contents.items;
  if (contents.items.length !== 1 || item.contentType !== "TEXT" || item.status !== "ACTIVE" || item.sortOrder !== 0 ||
      [item.assetKey, item.assetUrl, item.layoutJson].some((value) => value !== undefined && value !== null && value !== "")) return;
  return contents.view.notes[0];
}

export function readMemoryNoteWrite(input: unknown, cardId: string) {
  const { data } = updateReceipt.parse(input);
  return readMemoryContents({ data: { ...data, cardId } }, cardId);
}
