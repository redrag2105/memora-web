import { z } from "zod";
import { orderSelectionLimit } from "./order-selection.ts";
import { cartCheckoutQuote, readCartCheckoutQuote } from "./cart-checkout-quote.ts";
import { checkoutTicket } from "./cart-order.ts";
import { retailCarePlanCode, retailCarePlanQuote } from "./retail-care-plan.ts";
import { accountCartAddSchema } from "./account-cart.ts";
import { publicRingPackageSchema } from "./public-catalog.ts";
import { describeCartDesign, designPreviewSchema } from "./design-thumbnail.ts";

export const guestCartTemplateCode = "BAR_001_SW";

const size = z.number().positive();
const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const text = z.string().trim().min(1).max(250);
const currency = z.literal("VND");
const draftId = z.uuid();
const cartExpiry = z.iso.datetime({ offset: true }).optional();
export const guestCartDraftDetailQuerySchema = z.strictObject({ cartId: z.uuid(), draftId });

const guestCartSelection = z.strictObject({
  templateCode: z.literal(guestCartTemplateCode),
  variantId: z.uuid(),
  targetSize: size,
});
export const guestCartAddSchema = guestCartSelection.extend({
  carePlan: retailCarePlanQuote.extend({ estimatedTotal: money.positive() }).optional(),
});
export type GuestCartAddSelection = z.infer<typeof guestCartAddSchema> | z.infer<typeof accountCartAddSchema>;
type PlainGuestCartAddSelection = z.infer<typeof guestCartAddSchema>;

export function plainRingCartRequest({ variantId, targetSize, carePlan }: PlainGuestCartAddSelection) {
  return {
    templateVariantId: variantId, targetSize, gemstoneSelections: [],
    personalizationPackage: "NONE", memoryEnabled: false, maintenancePlan: carePlan?.code ?? "NONE",
  };
}
export const guestCartEstimateSchema = guestCartSelection.extend({
  templateId: z.uuid().optional(),
  personalizationPackage: z.literal("NONE"),
  maintenancePlan: z.literal(retailCarePlanCode).optional(),
});
export const guestCartUpdateSchema = z.strictObject({
  draftId,
  currentSize: size,
  targetSize: size,
  maintenancePlan: z.literal(retailCarePlanCode).optional(),
});
const gemstoneSelection = z.object({
  slotNumber: z.int().nonnegative().default(0), gemstoneOptionId: z.uuid(), certifiedGemstoneId: z.uuid().optional(),
});
const configuration = z.strictObject({
  personalizationPackage: publicRingPackageSchema,
  memoryEnabled: z.boolean(),
  gemstoneSelections: z.array(gemstoneSelection).max(64),
}).refine(({ personalizationPackage, memoryEnabled }) => personalizationPackage !== "NONE" || !memoryEnabled);
export const guestCartRemoveSchema = z.strictObject({ draftId, currentSize: size, configuration: configuration.optional() });

const guestCartItemSchema = z.object({
  draftId,
  updatedAt: z.iso.datetime({ offset: true }).optional().catch(undefined),
  templateVariantId: z.uuid(),
  templateCode: text,
  templateName: text,
  materialName: text,
  standardSize: size,
  targetSize: size,
  estimatedPrice: money.positive(),
  inStock: z.boolean().optional(),
  maintenancePlan: z.enum(["NONE", retailCarePlanCode]).optional().transform((plan) => plan === retailCarePlanCode ? plan : undefined),
  configuration: configuration.optional(),
  preview: designPreviewSchema.optional().catch(undefined),
});

const guestCartReviewSelectionSchema = guestCartItemSchema.pick({
  draftId: true, templateVariantId: true, targetSize: true, estimatedPrice: true, maintenancePlan: true, configuration: true,
}).strict();
export const guestCartDuplicateSchema = guestCartReviewSelectionSchema.extend({
  action: z.literal("duplicate"), cartId: z.uuid(), requestId: z.uuid(),
});
const guestCartReviewSchema = z.strictObject({
  action: z.literal("review"),
  preview: z.literal(true).optional(),
  cartId: z.uuid(),
  selected: z.array(guestCartReviewSelectionSchema).min(1).max(orderSelectionLimit)
    .refine((items) => new Set(items.map(({ draftId }) => draftId.toLowerCase())).size === items.length),
});
const guestCartAbandonSchema = z.strictObject({ action: z.literal("abandon"), cartId: z.uuid() });
export const guestCartPostSchema = z.union([
  guestCartAddSchema, accountCartAddSchema, guestCartDuplicateSchema, guestCartReviewSchema, guestCartAbandonSchema,
]);

const upstreamItem = guestCartItemSchema.omit({ configuration: true, preview: true }).extend({
  // Proto3 omits empty repeated fields and default scalars from the gateway payload.
  gemstoneSelections: z.array(gemstoneSelection).max(64).default([]),
  memoryEnabled: z.boolean().default(false),
  personalizationPackage: publicRingPackageSchema,
  status: z.literal("IN_CART"),
  currency,
});

export function sameGuestConfiguration(a: GuestCartItem["configuration"], b: GuestCartItem["configuration"]) {
  const key = (value: GuestCartItem["configuration"]) => value && [
    value.personalizationPackage, value.memoryEnabled, value.gemstoneSelections.map(({ slotNumber, gemstoneOptionId, certifiedGemstoneId }) =>
      `${slotNumber}:${gemstoneOptionId}:${certifiedGemstoneId ?? ""}`).sort(),
  ];
  return JSON.stringify(key(a)) === JSON.stringify(key(b));
}

export function canEditPlainGuestDraft(item: GuestCartItem) {
  return item.templateCode === guestCartTemplateCode && !item.configuration;
}

export const guestCartSchema = z.object({
  id: z.uuid(),
  items: z.array(guestCartItemSchema),
  totalEstimatedPrice: money,
  currency,
  expiresAt: cartExpiry,
});
export const guestCartDraftDetailSchema = z.object({ cartId: z.uuid(), item: guestCartItemSchema.omit({ preview: true }) });

const cartResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    id: z.uuid(),
    status: z.literal("ACTIVE"),
    itemsCount: z.number().int().nonnegative().default(0),
    totalEstimatedPrice: money.default(0),
    currency,
    expiresAt: cartExpiry,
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
  code: z.enum(["PRICE_CHANGED", "REPRICING_FAILED", "DRAFT_NOT_IN_CART", "OUT_OF_STOCK"]),
});
const reviewResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    isValid: z.boolean().default(false),
    totalEstimatedPrice: money.default(0),
    currency,
    issues: z.array(reviewIssue).max(orderSelectionLimit).default([]),
  }),
});
export const guestCartReviewResultSchema = z.discriminatedUnion("isValid", [
  z.object({ isValid: z.literal(true), totalEstimatedPrice: money.positive(), currency, checkoutQuote: cartCheckoutQuote.optional(),
    checkoutTicket: checkoutTicket.optional(), checkoutBlock: z.literal("guest-personalization").optional() }),
  z.object({ isValid: z.literal(false), totalEstimatedPrice: money.positive().optional(), issues: z.array(reviewIssue).min(1).max(orderSelectionLimit) }),
]);

export const guestCartReceiptSchema = z.object({ draftId, estimatedPrice: money.positive().optional() });
export const guestCartAbandonReceiptSchema = z.object({ cartId: z.uuid(), status: z.literal("ABANDONED") });
const abandonResponse = z.object({ statusCode: z.literal(200), data: guestCartAbandonReceiptSchema });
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
  return guestCartSchema.parse({ ...data, items: items.map((item) => {
    const { personalizationPackage, memoryEnabled, gemstoneSelections } = item;
    const custom = personalizationPackage !== "NONE" || memoryEnabled || gemstoneSelections.length > 0;
    return { ...item, preview: describeCartDesign(item.templateCode, item.templateVariantId, gemstoneSelections),
      ...(custom && { configuration: { personalizationPackage, memoryEnabled, gemstoneSelections } }) };
  }) });
}

export function isSameGuestCartItem(a: GuestCartItem, b: GuestCartItem) {
  return a.draftId === b.draftId && a.templateVariantId === b.templateVariantId && a.templateCode === b.templateCode &&
    a.templateName === b.templateName && a.materialName === b.materialName && a.standardSize === b.standardSize &&
    a.targetSize === b.targetSize && a.estimatedPrice === b.estimatedPrice && a.maintenancePlan === b.maintenancePlan &&
    sameGuestConfiguration(a.configuration, b.configuration);
}

export function readGuestCartWriteReceipt(
  input: unknown,
  expected: { variantId: string; targetSize: number; draftId?: string; maintenancePlan?: typeof retailCarePlanCode },
) {
  const item = (expected.draftId ? updateResponse : addResponse).parse(input).data.item;
  if (item.templateVariantId !== expected.variantId || item.targetSize !== expected.targetSize ||
      item.maintenancePlan !== expected.maintenancePlan || item.templateCode !== guestCartTemplateCode ||
      item.personalizationPackage !== "NONE" || item.memoryEnabled || item.gemstoneSelections.length ||
      (expected.draftId && item.draftId !== expected.draftId)) {
    throw new Error("Unexpected guest cart receipt");
  }
  return { draftId: item.draftId, ...(expected.maintenancePlan && { estimatedPrice: item.estimatedPrice }) };
}

export function readGuestCartAbandonReceipt(input: unknown, expectedCartId: string) {
  const { data } = abandonResponse.parse(input);
  if (data.cartId !== expectedCartId) throw new Error("Unexpected guest cart abandonment receipt");
  return data;
}

export function readCartRemoveReceipt(input: unknown, expectedDraftId: string) {
  const { data } = removeResponse.parse(input);
  if (data.removedDraftId !== expectedDraftId) throw new Error("Unexpected cart removal receipt");
  return guestCartReceiptSchema.parse({ draftId: data.removedDraftId });
}

export function readGuestCartDuplicateReceipt(input: unknown, source: GuestCartItem) {
  const { draft } = duplicateResponse.parse(input).data;
  if (draft.draftId === source.draftId || draft.templateVariantId !== source.templateVariantId ||
      draft.targetSize !== source.targetSize || draft.maintenancePlan !== source.maintenancePlan ||
      draft.templateCode !== source.templateCode || draft.personalizationPackage !== "NONE" || draft.memoryEnabled ||
      draft.gemstoneSelections.length) throw new Error("Unexpected guest cart duplicate receipt");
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
  const allNone = selected.every(({ configuration }) => !configuration || configuration.personalizationPackage === "NONE");
  const checkoutQuote = result.isValid ? readCartCheckoutQuote(input, selected, allNone) : undefined;
  return guestCartReviewResultSchema.parse({
    ...result,
    totalEstimatedPrice: result.isValid || (result.totalEstimatedPrice > 0 && result.issues.every(({ code }) => code === "PRICE_CHANGED"))
      ? result.totalEstimatedPrice : undefined,
    ...(checkoutQuote && { checkoutQuote }),
  });
}
