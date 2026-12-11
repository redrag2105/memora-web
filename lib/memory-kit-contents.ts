import { z } from "zod";
import { defaultMemoryCrop, memoryCrop, memoryLayout, memoryTextLength, type MemoryLayout, type MemoryPosterData } from "./memory-kit.ts";
import type { readMemoryContents } from "./memory-notes.ts";

type Contents = ReturnType<typeof readMemoryContents>;
const layoutKey = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
const layoutItem = z.object({ field: layoutKey.optional(), slot: layoutKey.optional(), crop: memoryCrop.optional().catch(undefined) });
type Row = {
  id?: string;
  contentType: Contents["items"][number]["contentType"];
  status: "ACTIVE" | "HIDDEN";
  sortOrder: number;
  title?: string;
  textContent?: string;
  assetKey?: string;
  layoutJson?: string;
};

function readLayout(value: unknown) {
  if (typeof value !== "string" || !value) return;
  try {
    return layoutItem.safeParse(JSON.parse(value)).data;
  } catch {
    return undefined;
  }
}

export function projectMemoryPresentation(contents: Contents, visiblePhotoIds: ReadonlySet<string>) {
  const layout = memoryLayout(contents.template);
  if (!layout) return;
  const text = new Map<string, string>();
  const photos = new Map<string, MemoryPosterData["photos"][string]>();
  const textIds: string[] = [];
  const fields = new Set(layout.fields.map(({ id }) => id));
  const slots = new Set(layout.layers.flatMap((layer) => layer.type === "photo" ? [layer.id] : []));
  for (const item of contents.items.filter(({ status }) => status === "ACTIVE").sort((a, b) => a.sortOrder - b.sortOrder)) {
    const metadata = readLayout(item.layoutJson);
    if (item.contentType === "TEXT" && typeof item.textContent === "string" && metadata?.field && fields.has(metadata.field) && !text.has(metadata.field)) {
      text.set(metadata.field, item.textContent);
      textIds.push(item.id);
    }
    if (item.contentType === "IMAGE" && visiblePhotoIds.has(item.id) && metadata?.slot && slots.has(metadata.slot) && !photos.has(metadata.slot)) {
      photos.set(metadata.slot, { id: item.id, crop: metadata.crop ?? defaultMemoryCrop });
    }
  }
  return { poster: { text: Object.fromEntries(text), photos: Object.fromEntries(photos) }, textIds };
}

export function projectMemoryPoster(contents: Contents, visiblePhotoIds: ReadonlySet<string>) {
  return projectMemoryPresentation(contents, visiblePhotoIds)?.poster;
}

export const memoryPosterChange = z.strictObject({
  templateId: z.uuid(), templateVersion: z.int().positive(), revision: z.string().regex(/^\d{1,20}$/),
  text: z.record(layoutKey, z.string().max(2000)), photos: z.record(layoutKey,
    z.union([z.strictObject({ crop: memoryCrop, replace: z.boolean() }), z.null()])),
});
export type MemoryPosterChange = z.infer<typeof memoryPosterChange>;

export function validatePosterChanges(change: MemoryPosterChange, layout: MemoryLayout) {
  const values = new Map(layout.fields.map(({ id, maxLength }) => [id, maxLength]));
  const slots = new Set(layout.layers.flatMap((layer) => layer.type === "photo" ? [layer.id] : []));
  for (const [id, value] of Object.entries(change.text)) {
    const max = values.get(id);
    if (max === undefined || memoryTextLength(value) > max) return { field: id };
  }
  if (Object.keys(change.photos).some((key) => !slots.has(key))) return { field: undefined };
}

export function updateMemoryPosterRows(contents: Contents, change: MemoryPosterChange, uploads: ReadonlyMap<string, string>) {
  const textFields = new Map(Object.entries(change.text));
  const updatedFields = new Set<string>();
  const photoSlots = new Map(Object.entries(change.photos));
  const rows: Row[] = [];
  let order = contents.items.reduce((highest, item) => Math.max(highest, item.sortOrder), -1);
  for (const { id, contentType, status, sortOrder, title, textContent, assetKey, layoutJson } of contents.items) {
    if ((title != null && typeof title !== "string") || (textContent != null && typeof textContent !== "string") ||
      (assetKey != null && typeof assetKey !== "string") || (layoutJson != null && typeof layoutJson !== "string")) return;
    const row = { id, contentType, status, sortOrder, title: title ?? undefined, textContent: textContent ?? undefined,
      assetKey: assetKey ?? undefined, layoutJson: layoutJson ?? undefined };
    const metadata = readLayout(layoutJson);
    if (status === "ACTIVE" && contentType === "TEXT" && metadata?.field && textFields.has(metadata.field)) {
      const value = textFields.get(metadata.field)!.normalize("NFC").trim();
      if (value) {
        rows.push(updatedFields.has(metadata.field) ? row : { ...row, textContent: value });
        updatedFields.add(metadata.field);
      }
      continue;
    }
    if (status === "ACTIVE" && contentType === "IMAGE" && metadata?.slot && photoSlots.has(metadata.slot)) {
      const photo = photoSlots.get(metadata.slot);
      if (photo) {
        const key = photo.replace ? uploads.get(metadata.slot) : row.assetKey;
        if (!key) return;
        const original = row.layoutJson ? JSON.parse(row.layoutJson) as Record<string, unknown> : {};
        rows.push({ ...row, assetKey: key, layoutJson: JSON.stringify({ ...original, slot: metadata.slot, crop: photo.crop }) });
        photoSlots.delete(metadata.slot);
      }
      continue;
    }
    rows.push(row);
  }
  for (const [field, input] of textFields) {
    const value = input.normalize("NFC").trim();
    if (value && !updatedFields.has(field)) {
      rows.push({ contentType: "TEXT", status: "ACTIVE", sortOrder: ++order, textContent: value, layoutJson: JSON.stringify({ field }) });
    }
  }
  for (const [slot, photo] of photoSlots) {
    if (!photo) continue;
    const assetKey = uploads.get(slot);
    if (!assetKey) return;
    rows.push({ contentType: "IMAGE", status: "ACTIVE", sortOrder: ++order, assetKey, layoutJson: JSON.stringify({ slot, crop: photo.crop }) });
  }
  if (rows.length > 50 || order > 2147483647) return;
  return rows.sort((left, right) => left.sortOrder - right.sortOrder);
}

export function matchesMemoryPosterChanges(contents: Contents, change: MemoryPosterChange, expected: readonly Row[]) {
  const cleanText = (value: string) => value.normalize("NFC").trim();
  const text = projectMemoryPoster(contents, new Set())?.text;
  if (!text || Object.entries(change.text).some(([field, value]) => cleanText(text[field] ?? "") !== cleanText(value))) return false;
  const photoAt = (rows: readonly (Pick<Row, "contentType" | "status" | "sortOrder"> & { layoutJson?: unknown; assetKey?: unknown })[], slot: string) =>
    rows.filter((row) => row.contentType === "IMAGE" && row.status === "ACTIVE" && readLayout(row.layoutJson)?.slot === slot)
      .sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return Object.entries(change.photos).every(([slot, changePhoto]) => {
    const actual = photoAt(contents.items, slot);
    if (!changePhoto) return !actual;
    const planned = photoAt(expected, slot);
    return Boolean(actual && planned?.assetKey && actual.assetKey === planned.assetKey &&
      JSON.stringify(readLayout(actual.layoutJson)?.crop) === JSON.stringify(changePhoto.crop));
  });
}
