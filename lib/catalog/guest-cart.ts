import { z } from "zod";

export const guestCartTemplateCode = "BAR_001_SW";

const size = z.number().positive();
const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const text = z.string().trim().min(1).max(250);
const currency = z.literal("VND");
const draftId = z.uuid();

export const guestCartAddSchema = z.strictObject({
  templateCode: z.literal(guestCartTemplateCode),
  variantId: z.uuid(),
  targetSize: size,
});
export const guestCartEstimateSchema = guestCartAddSchema.extend({
  templateId: z.uuid().optional(),
  personalizationPackage: z.literal("NONE"),
});
export const guestCartUpdateSchema = z.strictObject({
  draftId,
  currentSize: size,
  targetSize: size,
});
export const guestCartRemoveSchema = z.strictObject({ draftId, currentSize: size });
export const guestCartDuplicateSchema = guestCartRemoveSchema.extend({ action: z.literal("duplicate") });
export const guestCartReviewSchema = z.strictObject({
  action: z.literal("review"),
  selectedDraftIds: z.array(draftId).min(1).max(2).refine((ids) => new Set(ids).size === ids.length),
});
export const guestCartPostSchema = z.union([guestCartAddSchema, guestCartDuplicateSchema, guestCartReviewSchema]);

const guestCartItemSchema = z.object({
  draftId,
  templateVariantId: z.uuid(),
  templateCode: z.literal(guestCartTemplateCode),
  templateName: text,
  materialName: text,
  standardSize: size,
  targetSize: size,
  estimatedPrice: money.positive(),
});

const upstreamItem = guestCartItemSchema.extend({
  // Proto3 omits empty repeated fields and default scalars from the gateway payload.
  gemstoneSelections: z.array(z.unknown()).length(0).optional(),
  maintenancePlan: z.literal("NONE").optional(),
  memoryEnabled: z.literal(false).optional(),
  personalizationPackage: z.literal("NONE"),
  status: z.literal("IN_CART"),
  currency,
});

export const guestCartSchema = z.object({
  id: z.uuid(),
  items: z.array(guestCartItemSchema),
  totalEstimatedPrice: money,
  currency,
});

const cartResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    id: z.uuid(),
    status: z.literal("ACTIVE"),
    itemsCount: z.number().int().nonnegative().default(0),
    totalEstimatedPrice: money.default(0),
    currency,
    items: z.array(upstreamItem).default([]),
  }),
});

const addResponse = z.object({
  statusCode: z.literal(201),
  data: z.object({ item: upstreamItem, currency }),
});
const updateResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({ item: upstreamItem, currency }),
});
const removeResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({ removedDraftId: draftId, currency }),
});
const duplicateResponse = z.object({
  statusCode: z.literal(201),
  data: z.object({ draft: upstreamItem, currency }),
});
const reviewIssue = z.object({
  draftId,
  code: z.enum(["PRICE_CHANGED", "REPRICING_FAILED", "DRAFT_NOT_IN_CART"]),
});
const reviewResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    isValid: z.boolean().default(false),
    totalEstimatedPrice: money.default(0),
    currency,
    issues: z.array(reviewIssue).default([]),
  }),
});
export const guestCartReviewResultSchema = z.discriminatedUnion("isValid", [
  z.object({ isValid: z.literal(true), totalEstimatedPrice: money.positive(), currency }),
  z.object({ isValid: z.literal(false), issues: z.array(reviewIssue).min(1) }),
]);

export const guestCartReceiptSchema = z.object({ draftId });
export type GuestCart = z.infer<typeof guestCartSchema>;
export type GuestCartItem = z.infer<typeof guestCartItemSchema>;

export function readGuestCart(input: unknown): GuestCart {
  const { data } = cartResponse.parse(input);
  const { items, itemsCount, totalEstimatedPrice } = data;
  const total = items.reduce((sum, item) => sum + item.estimatedPrice, 0);
  if (itemsCount !== items.length || new Set(items.map((item) => item.draftId)).size !== items.length ||
      !Number.isSafeInteger(total) || total !== totalEstimatedPrice) {
    throw new Error("Invalid guest cart summary");
  }
  return guestCartSchema.parse(data);
}

export function readGuestCartWriteReceipt(
  input: unknown,
  expected: { variantId: string; targetSize: number; draftId?: string },
) {
  const item = (expected.draftId ? updateResponse : addResponse).parse(input).data.item;
  if (item.templateVariantId !== expected.variantId || item.targetSize !== expected.targetSize ||
      (expected.draftId && item.draftId !== expected.draftId)) {
    throw new Error("Unexpected guest cart receipt");
  }
  return guestCartReceiptSchema.parse(item);
}

export function readGuestCartRemoveReceipt(input: unknown, expectedDraftId: string) {
  const { data } = removeResponse.parse(input);
  if (data.removedDraftId !== expectedDraftId) throw new Error("Unexpected guest cart removal receipt");
  return guestCartReceiptSchema.parse({ draftId: data.removedDraftId });
}

export function readGuestCartDuplicateReceipt(input: unknown, source: GuestCartItem) {
  const { draft } = duplicateResponse.parse(input).data;
  if (draft.draftId === source.draftId || draft.templateVariantId !== source.templateVariantId ||
      draft.targetSize !== source.targetSize) throw new Error("Unexpected guest cart duplicate receipt");
  return guestCartItemSchema.parse(draft);
}

export function readGuestCartReview(input: unknown, selected: GuestCartItem[]) {
  const result = reviewResponse.parse(input).data;
  const currentTotal = selected.reduce((sum, item) => sum + item.estimatedPrice, 0);
  if (result.isValid && (result.issues.length || result.totalEstimatedPrice !== currentTotal)) {
    throw new Error("Unexpected current total for selected rings");
  }
  const draftIds = new Set(selected.map(({ draftId }) => draftId));
  if (!result.isValid && (!result.issues.length || result.issues.some(({ draftId }) => !draftIds.has(draftId)))) {
    throw new Error("Unexpected price check for selected rings");
  }
  return guestCartReviewResultSchema.parse(result);
}
