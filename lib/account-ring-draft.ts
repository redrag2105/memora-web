import { z } from "zod";

const id = z.uuid();
const size = z.number().positive();
const revision = z.string().regex(/^[a-f0-9]{16}$/);
const stoneChange = z.strictObject({ slotNumber: z.int().nonnegative(), gemstoneOptionId: id });
export const ringDraftQuery = z.strictObject({ order: id, ring: id, version: id });
export const ringDraftView = z.object({
  version: id, revision, targetSize: size, memoryEnabled: z.boolean(),
  sizeRange: z.object({ min: size, max: size }).nullable(),
  gemstoneSlots: z.array(stoneChange.extend({
    optionName: z.string(), options: z.array(z.object({ id, name: z.string() })),
  })).optional(),
});
export const ringDraftPatch = ringDraftQuery.extend({
  revision,
  targetSize: size.refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8).optional(),
  memoryEnabled: z.boolean().optional(),
  gemstoneSelections: z.array(stoneChange).min(1).max(50)
    .refine((rows) => new Set(rows.map(({ slotNumber }) => slotNumber)).size === rows.length).optional(),
}).refine((value) => value.targetSize !== undefined || value.memoryEnabled !== undefined || value.gemstoneSelections !== undefined);
