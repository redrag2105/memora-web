import { z } from "zod";
import { orderSelectionLimit } from "./order-selection.ts";
import { cartCheckoutQuote, readCartCheckoutQuote } from "./cart-checkout-quote.ts";
import { checkoutNotice, checkoutTicket } from "./cart-order.ts";
import { publicRingPackageSchema, storefrontTemplateCodeSchema } from "./public-catalog.ts";
import { retailCarePlanCode, retailCarePlanQuote } from "./retail-care-plan.ts";
import { certifiedPricePair, distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneChoices, gemstoneLimit } from "./gemstone-selection.ts";
import { describeCartDesign, designPreviewSchema } from "./design-thumbnail.ts";

const money = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const size = z.number().positive();
const label = z.string().trim().min(1).max(250);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const cartGemstone = gemstoneChoiceSchema.extend({ price: money.positive() }).refine(certifiedPricePair);
export const accountCartAddSchema = z.strictObject({
  templateCode: storefrontTemplateCodeSchema,
  templateId: z.uuid().optional(),
  variantId: z.uuid(),
  targetSize: size,
  personalizationPackage: publicRingPackageSchema.default("NONE"),
  memoryEnabled: z.boolean().default(false),
  gemstone: cartGemstone.optional(),
  gemstones: z.array(cartGemstone).max(gemstoneLimit).refine(distinctGemstoneChoices).optional(),
  carePlan: retailCarePlanQuote.optional(),
  estimatedPrice: money.positive(),
}).refine(({ personalizationPackage, memoryEnabled, gemstone, gemstones }) =>
  (!memoryEnabled || personalizationPackage !== "NONE") && !(gemstone && gemstones));
export const accountCartAddReceiptSchema = z.object({ draftId: z.uuid(), estimatedPrice: money.positive() });
export type AccountCartAddSelection = z.infer<typeof accountCartAddSchema>;
const itemSummary = z.object({
  templateName: label, materialName: label, targetSize: size, estimatedPrice: money,
  templateCode: storefrontTemplateCodeSchema.optional(),
  personalizationPackage: publicRingPackageSchema,
  memoryEnabled: z.boolean(), hasMaintenance: z.boolean(), gemstoneCount: z.int().nonnegative(),
  inStock: z.boolean().optional(),
  preview: designPreviewSchema.optional().catch(undefined),
  maintenancePlan: z.literal(retailCarePlanCode).optional(),
});
// Presentation data for an exact quoted revision. The legacy cart mapper never supplies this.
const bagQuote = z.object({
  draftId: z.uuid(), version: z.int().positive(), amount: money.positive(), explanation: label,
  lines: z.array(z.object({ label, amount: money })).min(1),
}).refine(quote => quote.lines.reduce((sum, line) => sum + line.amount, 0) === quote.amount);
export type BagQuote = z.infer<typeof bagQuote>;
const itemView = itemSummary.extend({
  updatedAt: z.iso.datetime({ offset: true }).optional(), draftId: z.uuid(),
  reviewKey: digest.optional(), duplicateKey: digest.optional(), removeKey: digest.optional(),
  designVersion: z.int().positive().optional(),
  quote: bagQuote.optional(),
}).refine(item => !item.quote || item.quote.draftId === item.draftId && item.quote.amount === item.estimatedPrice);
const cartView = z.object({ id: z.uuid().optional(), items: z.array(itemView), totalEstimatedPrice: money });
export const accountCartViewSchema = z.object({ cart: cartView, claimKey: digest.optional() });
export const guestClaimPreviewSchema = z.object({ items: z.array(itemSummary), revision: digest.optional() });
export const cartClaimResultSchema = accountCartViewSchema.extend({
  guest: guestClaimPreviewSchema, moved: z.int().nonnegative(), repriced: z.int().nonnegative(),
});
export type AccountCartView = z.infer<typeof accountCartViewSchema>;
export type GuestClaimPreview = z.infer<typeof guestClaimPreviewSchema>;

export const accountCartDuplicateInput = z.strictObject({ draftId: z.uuid(), duplicateKey: digest, requestId: z.uuid() });
export const accountCartDuplicateResult = accountCartViewSchema.extend({ copiedDraftId: z.uuid() });
export const accountCartRemoveInput = z.strictObject({ draftId: z.uuid(), removeKey: digest });
export const accountCartRemoveResult = accountCartViewSchema.extend({
  draftId: z.uuid(), outcome: z.enum(["removed", "no-longer-in-cart"]),
});

const checkoutIssue = z.object({
  draftId: z.uuid(), code: z.enum(["PRICE_CHANGED", "REPRICING_FAILED", "DRAFT_NOT_IN_CART", "OUT_OF_STOCK"]),
});
export const accountCartReviewInput = z.strictObject({
  preview: z.literal(true).optional(),
  selected: z.array(z.strictObject({ draftId: z.uuid(), reviewKey: digest })).min(1).max(orderSelectionLimit)
    .refine((items) => new Set(items.map(({ draftId }) => draftId.toLowerCase())).size === items.length),
});
export const accountCartReviewResult = z.discriminatedUnion("isValid", [
  z.object({ isValid: z.literal(true), totalEstimatedPrice: money.positive(), checkoutQuote: cartCheckoutQuote.optional(),
    checkoutTicket: checkoutTicket.optional(), preP1Notice: checkoutNotice.optional() }),
  z.object({ isValid: z.literal(false), totalEstimatedPrice: money.positive().optional(), issues: z.array(checkoutIssue).min(1).max(orderSelectionLimit) }),
]);
export type AccountCartReview = z.infer<typeof accountCartReviewResult>;

export const checkoutValidationResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    isValid: z.boolean().default(false), totalEstimatedPrice: money.default(0), currency: z.literal("VND"),
    issues: z.array(checkoutIssue).max(orderSelectionLimit).default([]),
  }),
});

const upstreamItem = itemSummary.omit({ hasMaintenance: true, gemstoneCount: true, preview: true }).extend({
  draftId: z.uuid(), templateVariantId: z.uuid(), templateCode: z.string().trim().max(250).default(""),
  templateName: z.string().trim().max(250).default(""), materialName: z.string().trim().max(250).default(""),
  standardSize: z.number().nonnegative().default(0), estimatedPrice: money.default(0),
  estimatedPriceAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional().catch(undefined),
  memoryEnabled: z.boolean().default(false), maintenancePlan: label.default("NONE"),
  gemstoneSelections: z.array(z.object({
    slotNumber: z.int().nonnegative().default(0), gemstoneOptionId: z.uuid(), certifiedGemstoneId: z.uuid().optional(),
  })).default([]),
  currency: z.literal("VND"), status: z.literal("IN_CART"),
});
const upstreamCart = z.object({
  statusCode: z.literal(200),
  data: z.object({
    id: z.uuid(), status: z.literal("ACTIVE"), itemsCount: z.int().nonnegative().default(0),
    currency: z.literal("VND"), totalEstimatedPrice: money.default(0),
    expiresAt: z.iso.datetime({ offset: true }).optional(), items: z.array(upstreamItem).default([]),
  }),
});
const duplicateReceipt = z.object({
  statusCode: z.literal(201), data: z.object({ draft: upstreamItem, currency: z.literal("VND") }),
});
const addReceipt = z.object({
  statusCode: z.literal(201), data: z.object({ item: upstreamItem, currency: z.literal("VND") }),
});

export const claimReceipt = z.object({
  statusCode: z.literal(200),
  data: z.object({
    cartId: z.uuid(),
    drafts: z.array(z.object({ sourceDraftId: z.uuid(), draftId: z.uuid(), previousEstimatedPrice: money.default(0),
      estimatedPrice: money.default(0), priceChanged: z.boolean().default(false) })).default([]),
    issues: z.array(z.object({ draftId: z.uuid(), code: z.literal("DRAFT_REVALIDATION_FAILED") })).default([]),
  }),
});

export function readActiveCart(input: unknown) {
  const { data } = upstreamCart.parse(input);
  const total = data.items.reduce((sum, item) => sum + item.estimatedPrice, 0);
  if (data.itemsCount !== data.items.length || new Set(data.items.map(({ draftId }) => draftId)).size !== data.items.length ||
      total !== data.totalEstimatedPrice || (data.expiresAt && Date.parse(data.expiresAt) <= Date.now())) {
    throw new Error("Invalid active cart summary");
  }
  return data;
}

export type ActiveCart = ReturnType<typeof readActiveCart>;
type ActiveCartItem = ActiveCart["items"][number];

export function matchesAccountCartAdd(item: ActiveCartItem, expected: AccountCartAddSelection) {
  const stones = gemstoneChoices(expected);
  const gemstoneMatches = item.gemstoneSelections.length === stones.length && stones.every((stone) =>
    item.gemstoneSelections.some((saved) => saved.gemstoneOptionId === stone.optionId &&
      saved.slotNumber === stone.slotNumber && saved.certifiedGemstoneId === stone.certifiedGemstoneId));
  return item.templateCode === expected.templateCode && item.templateVariantId === expected.variantId &&
    item.targetSize === expected.targetSize && item.personalizationPackage === expected.personalizationPackage &&
    item.memoryEnabled === expected.memoryEnabled && gemstoneMatches &&
    item.maintenancePlan === (expected.carePlan?.code ?? "NONE") && item.estimatedPrice > 0;
}

export function readAccountCartAddReceipt(input: unknown, expected: AccountCartAddSelection) {
  const { data: { item } } = addReceipt.parse(input);
  if (!matchesAccountCartAdd(item, expected)) throw new Error("Unexpected account cart add receipt");
  return accountCartAddReceiptSchema.parse(item);
}

export function summarizeCartItem(item: ActiveCartItem) {
  return itemSummary.parse({
    ...item,
    templateName: item.templateName || item.templateCode || "Saved ring",
    templateCode: storefrontTemplateCodeSchema.safeParse(item.templateCode).data,
    materialName: item.materialName || "Material unavailable",
    hasMaintenance: item.maintenancePlan !== "NONE",
    maintenancePlan: item.maintenancePlan === retailCarePlanCode ? retailCarePlanCode : undefined,
    gemstoneCount: item.gemstoneSelections.length,
    preview: describeCartDesign(item.templateCode, item.templateVariantId, item.gemstoneSelections),
  });
}

function draftSelection(item: ActiveCartItem) {
  return [item.templateVariantId, item.targetSize, item.personalizationPackage, item.memoryEnabled,
    item.maintenancePlan, item.gemstoneSelections.map(({ slotNumber, gemstoneOptionId, certifiedGemstoneId }) =>
      [slotNumber, gemstoneOptionId, certifiedGemstoneId]).sort()];
}

export function cartItemConfiguration(item: ActiveCartItem) {
  return [item.draftId, ...draftSelection(item)];
}

export function canDuplicateAccountCartItem(item: ActiveCartItem) {
  return item.personalizationPackage === "NONE" && !item.memoryEnabled && item.estimatedPrice > 0 &&
    !item.gemstoneSelections.length && item.maintenancePlan === "NONE";
}

export function readAccountCartDuplicateReceipt(input: unknown, source: ActiveCartItem) {
  const { draft } = duplicateReceipt.parse(input).data;
  if (!canDuplicateAccountCartItem(draft) || draft.draftId === source.draftId ||
      JSON.stringify(draftSelection(draft)) !== JSON.stringify(draftSelection(source))) {
    throw new Error("Unexpected account cart duplicate receipt");
  }
  return draft;
}

export function readAccountCartReview(input: unknown, selected: ActiveCartItem[]): AccountCartReview {
  const { data } = checkoutValidationResponse.parse(input);
  const { isValid, totalEstimatedPrice, issues } = data;
  if (isValid) {
    const savedTotal = selected.reduce((sum, item) => sum + item.estimatedPrice, 0);
    if (issues.length || totalEstimatedPrice !== savedTotal) throw new Error("Unexpected account Cart estimate");
    const checkoutQuote = readCartCheckoutQuote(input, selected, selected.every(({ personalizationPackage }) => personalizationPackage === "NONE"));
    return { isValid: true, totalEstimatedPrice, ...(checkoutQuote && { checkoutQuote }) };
  }
  const affected = new Set(issues.map(({ draftId }) => draftId));
  if (!issues.length || affected.size !== issues.length || issues.some(({ draftId }) => !selected.some((item) => item.draftId === draftId))) {
    throw new Error("Unexpected account Cart validation issues");
  }
  const hasCompleteEstimate = totalEstimatedPrice > 0 && issues.every(({ code }) => code === "PRICE_CHANGED");
  return { isValid: false, issues, ...(hasCompleteEstimate && { totalEstimatedPrice }) };
}
