import { z } from "zod";

export const designCodeInput = z.strictObject({ code: z.string().trim().regex(/^DC-[a-f0-9]{32}$/) });
const slot = z.int().nonnegative();
export const designPreviewSchema = z.object({
  targetSize: z.number().positive(),
  personalizationPackage: z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]),
  maintenancePlan: z.enum(["NONE", "POLISHING_3Y", "LIFETIME_POLISHING"]).optional(),
  estimatedPrice: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
  currency: z.literal("VND"),
  expiresAt: z.iso.datetime({ offset: true }),
  requiredCertifiedSlots: z.array(slot).max(30),
  gemstoneCount: z.int().min(0).max(30),
});

const responseSchema = z.object({
  statusCode: z.literal(200),
  data: designPreviewSchema.omit({ gemstoneCount: true }).extend({
    templateVariantId: z.uuid(),
    gemstoneSelections: z.array(z.object({ slotNumber: slot.default(0), gemstoneOptionId: z.uuid() })).max(30).default([]),
    requiredCertifiedSlots: designPreviewSchema.shape.requiredCertifiedSlots.default([]),
  }),
});

export function readDesignCodePreview(payload: unknown) {
  const { data } = responseSchema.parse(payload);
  const slots = new Set(data.gemstoneSelections.map(({ slotNumber }) => slotNumber));
  const required = new Set(data.requiredCertifiedSlots);
  if (slots.size !== data.gemstoneSelections.length || required.size !== data.requiredCertifiedSlots.length ||
      [...required].some((slotNumber) => !slots.has(slotNumber)) ||
      (required.size > 0) !== (data.estimatedPrice === undefined)) {
    throw new Error("The design preview is inconsistent.");
  }
  if (Date.parse(data.expiresAt) <= Date.now()) return null;
  return designPreviewSchema.parse({ ...data, gemstoneCount: slots.size });
}
