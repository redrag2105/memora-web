import { z } from "zod";
import type { MemoryCard } from "./memory-cards.ts";

const noteSchema = z.object({
  id: z.uuid(),
  title: z.string().max(400).refine((value) => [...value].length <= 200).optional(),
  text: z.string().min(1).max(32_000).refine((value) => value.trim().length > 0),
});
const maximumItems = 200;

export const memoryNotesSchema = z.object({ cardId: z.uuid(), notes: z.array(noteSchema).max(maximumItems) });
export type MemoryNote = z.infer<typeof noteSchema>;

const itemSchema = z.object({
  id: z.uuid(),
  memoryCardId: z.uuid(),
  contentType: z.enum(["TEXT", "IMAGE", "AUDIO", "VIDEO"]),
  status: z.enum(["ACTIVE", "HIDDEN"]),
  sortOrder: z.number().int().nonnegative(),
  title: z.unknown(),
  textContent: z.unknown(),
});
const upstreamResponse = z.object({ data: z.object({ cardId: z.uuid(), items: z.array(itemSchema).max(maximumItems) }) });

export function isEligibleForSavedNotes(card: MemoryCard) {
  return card.status === "ACTIVE" && !card.hasPin && !card.isLocked;
}

export function readMemoryNotes(input: unknown, cardId: string) {
  const { data } = upstreamResponse.parse(input);
  if (data.cardId !== cardId || data.items.some((item) => item.memoryCardId !== cardId) ||
    new Set(data.items.map((item) => item.id)).size !== data.items.length) {
    throw new Error("Unexpected Memory contents");
  }
  const notes = data.items
    .filter((item) => item.contentType === "TEXT" && item.status === "ACTIVE")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({ id: item.id, title: item.title ?? undefined, text: item.textContent }));
  return memoryNotesSchema.parse({ cardId, notes });
}
