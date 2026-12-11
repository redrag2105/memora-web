import { z } from "zod";
import type { MemoryCard } from "./memory-cards.ts";
import { memoryPhotoGallery, memoryPhotoKeyType } from "./memory-photo.ts";
import { memoryMediaItemsSchema } from "./memory-media.ts";
import { memoryTemplate, upstreamMemorySignature } from "./memory-templates.ts";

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
  photos: memoryPhotoGallery.optional(),
  media: memoryMediaItemsSchema.optional(),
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
  template: memoryTemplate.extend({ signatureArtwork: upstreamMemorySignature.optional().catch(undefined) }).nullish().catch(undefined),
}) });
const updateReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  revision, success: z.literal(true), items: z.array(itemSchema).min(1).max(maximumItems),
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
  const { signatureArtwork, ...template } = data.template ?? {};
  return { items: data.items, revision: data.revision, template: data.template ? memoryTemplate.parse(template) : data.template,
    signatureArtwork, view: memoryNotesSchema.parse({ cardId, notes }) };
}

export function readMemoryNotes(input: unknown, cardId: string) {
  return readMemoryContents(input, cardId).view;
}

type PreservedMemoryItem = { title?: string; textContent?: string; sortOrder: number; status: "ACTIVE" | "HIDDEN" } &
  ({ contentType: "TEXT" } | { contentType: "IMAGE"; assetKey: string });

export function readPreservableMemory(contents: ReturnType<typeof readMemoryContents>) {
  const { items, view, revision } = contents;
  if (!revision || new Set(items.map(({ sortOrder }) => sortOrder)).size !== items.length) return;
  const preserved: PreservedMemoryItem[] = [];
  for (const { status, contentType, sortOrder, layoutJson, assetKey, assetUrl, title, textContent } of items) {
    if ((layoutJson != null && layoutJson !== "") || sortOrder > 2147483647) return;
    if ((title != null && typeof title !== "string") || (textContent != null && typeof textContent !== "string")) return;
    const common = { title: title ?? undefined, textContent: textContent ?? undefined, sortOrder, status };
    if (contentType === "TEXT") {
      if ((assetKey != null && assetKey !== "") || (assetUrl != null && assetUrl !== "")) return;
      preserved.push({ ...common, contentType });
    } else {
      if (contentType !== "IMAGE" || typeof assetKey !== "string" || !memoryPhotoKeyType(assetKey, view.cardId)) return;
      preserved.push({ ...common, contentType, assetKey });
    }
  }
  const rows = preserved.sort((a, b) => a.sortOrder - b.sortOrder);
  const lastSortOrder = rows.at(-1)?.sortOrder ?? -1;
  const appendOrder = rows.length < maximumItems && lastSortOrder < 2147483647 ? lastSortOrder + 1 : undefined;
  return { revision, rows, appendOrder };
}

export function readEditableMemory(contents: ReturnType<typeof readMemoryContents>) {
  const { view } = contents;
  const preserved = readPreservableMemory(contents);
  if (!preserved || view.notes.length > 1) return;
  const { revision, rows, appendOrder } = preserved;
  const note = view.notes[0];
  const noteSortOrder = rows.find(({ contentType, status }) => contentType === "TEXT" && status === "ACTIVE")?.sortOrder ?? appendOrder;
  if (noteSortOrder === undefined) return;
  return { revision, note, noteSortOrder, retained: rows.filter(({ sortOrder }) => sortOrder !== noteSortOrder) };
}

export function readMemoryNoteWrite(input: unknown, cardId: string) {
  const { data } = updateReceipt.parse(input);
  return readMemoryContents({ data: { ...data, cardId } }, cardId);
}
