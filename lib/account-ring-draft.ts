import { z } from "zod";

const id = z.uuid();
const size = z.number().positive();
const revision = z.string().regex(/^[a-f0-9]{16}$/);
export const ringDraftQuery = z.strictObject({ order: id, ring: id, version: id });
export const ringDraftView = z.object({
  version: id, revision, targetSize: size, memoryEnabled: z.boolean(),
  sizeRange: z.object({ min: size, max: size }).nullable(),
});
export const ringDraftPatch = ringDraftQuery.extend({
  revision,
  targetSize: size.refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8).optional(),
  memoryEnabled: z.boolean().optional(),
}).refine((value) => value.targetSize !== undefined || value.memoryEnabled !== undefined);
