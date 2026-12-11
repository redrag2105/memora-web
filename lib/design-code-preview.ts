import { z } from "zod";
import { designPreviewSchema as thumbnailDescriptor } from "./catalog/design-thumbnail.ts";

export const designCodeInput = z.strictObject({ code: z.string().trim().regex(/^DC-[a-f0-9]{32}$/) });
const sourceRevision = z.string().regex(/^[a-f0-9]{16}$/);
const price = z.int().nonnegative();
const time = z.iso.datetime({ offset: true });
const reviewFields = z.object({ expectedSourceRevision: sourceRevision, previewEstimatedPrice: price, expiresAt: time });
export const designCodeReviewSchema = reviewFields.extend({ proof: z.string().regex(/^[a-f0-9]{64}$/) });
export const redeemDesignCodeInput = z.strictObject({ code: designCodeInput.shape.code, review: designCodeReviewSchema });
const slot = z.int().nonnegative();
const materialName = z.string().trim().min(1).max(250);
export const designPreviewSchema = z.object({
  targetSize: z.number().positive(),
  materialName: materialName.optional(),
  personalizationPackage: z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]),
  maintenancePlan: z.enum(["NONE", "POLISHING_3Y", "LIFETIME_POLISHING"]).optional(),
  estimatedPrice: price.optional(),
  currency: z.literal("VND"),
  expiresAt: time,
  requiredCertifiedSlots: z.array(slot).max(30),
  gemstoneCount: z.int().min(0).max(30),
  review: designCodeReviewSchema.optional(),
  thumbnail: thumbnailDescriptor.optional(),
});

const responseSchema = z.object({
  statusCode: z.literal(200),
  data: designPreviewSchema.omit({ gemstoneCount: true, materialName: true, review: true, thumbnail: true }).extend({
    templateVariantId: z.uuid(),
    sourceRevision: sourceRevision.optional(),
    gemstoneSelections: z.array(z.object({ slotNumber: slot.default(0), gemstoneOptionId: z.uuid() })).max(30).default([]),
    requiredCertifiedSlots: designPreviewSchema.shape.requiredCertifiedSlots.default([]),
  }),
});
export const designCodeMaterialResponse = z.object({
  statusCode: z.literal(200),
  data: z.tuple([z.object({ templateVariantId: z.uuid(), materialName, templateId: z.uuid().optional().catch(undefined) })]),
});
export const savedDesignCode = z.object({ draftId: z.uuid(), estimatedPrice: price });
export const designCodeReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  draft: z.object({ draftId: z.uuid(), status: z.literal("IN_CART") }), estimatedPrice: price, currency: z.literal("VND"),
}) });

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
  const preview = designPreviewSchema.parse({ ...data, gemstoneCount: slots.size });
  const review = required.size === 0 && data.sourceRevision && data.estimatedPrice !== undefined
    ? reviewFields.parse({ expectedSourceRevision: data.sourceRevision, previewEstimatedPrice: data.estimatedPrice, expiresAt: data.expiresAt }) : undefined;
  return { preview, review, templateVariantId: data.templateVariantId, gemstoneSelections: data.gemstoneSelections };
}
