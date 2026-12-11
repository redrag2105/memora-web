import type { MemoryCrop, MemoryLayout, MemoryPosterData } from "./memory-kit.ts";

export type PhotoEdit = { crop: MemoryCrop; file?: File };

export type PosterDraft = {
  text: Record<string, { value: string; baseline: string }>;
  photos: Record<string, { value: PhotoEdit | null; baseline?: string }>;
  access?: { view: string; expiresAt: number };
};

export function transferPosterDraft(draft: PosterDraft | undefined, layout: MemoryLayout | undefined) {
  if (!draft) return;
  const fields = new Set(layout?.fields.map(({ id }) => id));
  const slots = new Set(layout?.layers.flatMap((layer) => layer.type === "photo" ? [layer.id] : []));
  return {
    draft: {
      text: Object.fromEntries(Object.entries(draft.text).filter(([id]) => fields.has(id))),
      photos: Object.fromEntries(Object.entries(draft.photos).filter(([id]) => slots.has(id))),
      access: draft.access,
    },
    omitted: Object.keys(draft.text).filter((id) => !fields.has(id)).length + Object.keys(draft.photos).filter((id) => !slots.has(id)).length,
  };
}

export function restorePosterDraft(poster: MemoryPosterData, draft: PosterDraft) {
  const text = { ...poster.text };
  const photos: Record<string, PhotoEdit | null> = {};
  let textChangedElsewhere = false;
  let skippedPhotos = 0;
  for (const [id, { value, baseline }] of Object.entries(draft.text)) {
    const current = (poster.text[id] ?? "").normalize("NFC").trim();
    if (current !== baseline && current !== value) textChangedElsewhere = true;
    text[id] = value;
  }
  for (const [id, { value, baseline }] of Object.entries(draft.photos)) {
    if (!value?.file && baseline !== poster.photos[id]?.id) {
      skippedPhotos++;
      continue;
    }
    if (value || poster.photos[id]) photos[id] = value;
  }
  return { text, photos, textChangedElsewhere, skippedPhotos };
}
