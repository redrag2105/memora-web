import { z } from "zod";
import { studioDraftLifetime } from "./catalog/studio-draft.ts";
import { memoryCrop, memoryLayout, memoryTextLength } from "./memory-kit.ts";
import { maxMemoryPhotoBytes } from "./memory-photo.ts";
import type { PosterDraft } from "./memory-poster-draft.ts";

export type StudioMemoryScope = { owner: string; design: string; source?: "product" | "checkout" };
const keepsakeResume = z.strictObject({
  step: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  tab: z.enum(["words", "photos", "engravings"]),
});
export type KeepsakeResume = z.infer<typeof keepsakeResume>;
export class StudioMemoryConflictError extends Error {
  constructor() { super("This draft changed in another tab. Reopen it to review the saved version before replacing your edits."); }
}
export type StudioMemoryDraft = {
  timing: "deferred" | "design";
  letter?: { id: string; version: number; draft: PosterDraft };
  envelope?: string;
  visible: Record<string, boolean>;
  resume?: KeepsakeResume;
};

const scopeSchema = z.strictObject({ owner: z.string().regex(/^account-[a-f0-9]{64}$/), design: z.uuid(),
  source: z.enum(["product", "checkout"]).optional() });
const fileSchema = z.instanceof(File).refine((file) => file.size > 0 && file.size <= maxMemoryPhotoBytes &&
  ["image/jpeg", "image/png", "image/webp"].includes(file.type));
const valueSchema = z.strictObject({
  timing: z.enum(["deferred", "design"]),
  letter: z.strictObject({
    id: z.string(), version: z.int().positive(),
    draft: z.strictObject({
      text: z.record(z.string(), z.strictObject({ value: z.string().max(2000), baseline: z.literal("") })),
      photos: z.record(z.string(), z.strictObject({
        value: z.strictObject({ crop: memoryCrop, file: fileSchema }).nullable(), baseline: z.undefined().optional(),
      })),
      access: z.undefined().optional(),
    }),
  }).optional(),
  envelope: z.string().regex(/^[a-z-]+$/).max(50).optional(),
  visible: z.record(z.string().max(80), z.boolean()),
  resume: keepsakeResume.optional(),
}).superRefine(({ letter }, context) => {
  if (!letter) return;
  const layout = memoryLayout({ kitTemplateId: letter.id, templateVersion: letter.version });
  if (!layout || Object.entries(letter.draft.text).some(([id, { value }]) =>
    !layout.fields.some((field) => field.id === id && memoryTextLength(value) <= field.maxLength)) ||
    Object.keys(letter.draft.photos).some((id) => !layout.layers.some((layer) => layer.type === "photo" && layer.id === id))) {
    context.addIssue({ code: "custom", message: "Draft contents do not match the selected letter" });
  }
});

const recordSchema = z.strictObject({
  key: z.string(), ...scopeSchema.shape, version: z.literal(1),
  revision: z.uuid(), expiresAt: z.int(), value: valueSchema,
});
export type StudioMemoryRecord = z.output<typeof recordSchema>;
const recordKey = ({ owner, design, source }: StudioMemoryScope) => JSON.stringify(source ? [owner, design, source] : [owner, design]);

export function projectStudioMemoryRecord(input: unknown, scope: StudioMemoryScope, now: number) {
  const data = recordSchema.safeParse(input).data;
  return data?.key === recordKey(scope) && data.owner === scope.owner && data.design === scope.design &&
    data.source === scope.source && data.expiresAt > now ? data : undefined;
}

async function open() {
  return await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("memora-private-keepsakes", 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("drafts", { keyPath: "key" }).createIndex("expiresAt", "expiresAt");
    request.onerror = () => reject(request.error);
    request.onblocked = () => { blocked = true; reject(new Error("Memory storage is busy in another tab.")); };
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
  });
}

export async function readStudioMemory(scope: StudioMemoryScope) {
  const checked = scopeSchema.parse(scope);
  const db = await open();
  try {
    return await new Promise<StudioMemoryRecord | undefined>((resolve, reject) => {
      const request = db.transaction("drafts").objectStore("drafts").get(recordKey(checked));
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(projectStudioMemoryRecord(request.result, checked, Date.now()));
    });
  } finally { db.close(); }
}

export async function saveStudioMemory(scope: StudioMemoryScope, value: StudioMemoryDraft, expectedRevision?: string, signal?: AbortSignal) {
  const checked = scopeSchema.parse(scope);
  const now = Date.now();
  const record = recordSchema.parse({ ...checked, key: recordKey(checked), version: 1, revision: crypto.randomUUID(),
    expiresAt: now + studioDraftLifetime, value });
  const db = await open();
  try {
    signal?.throwIfAborted();
    return await new Promise<StudioMemoryRecord>((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      const abort = () => tx.abort();
      signal?.addEventListener("abort", abort, { once: true });
      const store = tx.objectStore("drafts");
      const read = store.get(record.key);
      let conflict = false;
      read.onsuccess = () => {
        if (projectStudioMemoryRecord(read.result, checked, now)?.revision !== expectedRevision) { conflict = true; tx.abort(); return; }
        store.put(record);
        const expired = store.index("expiresAt").openCursor(IDBKeyRange.upperBound(now));
        expired.onsuccess = () => {
          const cursor = expired.result;
          if (cursor) { cursor.delete(); cursor.continue(); }
        };
      };
      tx.oncomplete = () => { signal?.removeEventListener("abort", abort); resolve(record); };
      tx.onabort = () => {
        signal?.removeEventListener("abort", abort);
        reject(conflict ? new StudioMemoryConflictError() : tx.error ?? new Error("The draft write was interrupted."));
      };
    });
  } finally { db.close(); }
}
