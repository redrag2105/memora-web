import { z } from "zod";
import { publicCatalogMaterialCodeSchema, publicRingPackageSchema, storefrontTemplateCodeSchema } from "./public-catalog.ts";
import { retailCarePlanQuote } from "./retail-care-plan.ts";
import { gemstoneAnchorMetadataSchema, gemstoneAnchorSchema, gemstoneAppearanceSchema } from "./gemstone-preview.ts";
import { gemstoneChoiceSchema, gemstoneLimit } from "./gemstone-selection.ts";

export const studioChapters = ["aurelia", "rose-memory", "nocturne"] as const;
export const studioChapterSchema = z.enum(studioChapters);
export type StudioChapter = z.infer<typeof studioChapterSchema>;

export const studioPieceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  templateCode: storefrontTemplateCodeSchema.optional(),
  image: z.string().optional(),
});
const studioCollectionSchema = z.object({
  id: studioChapterSchema,
  name: z.string(),
  material: publicCatalogMaterialCodeSchema,
  pieces: z.array(studioPieceSchema),
});
export const studioCollectionsSchema = z.object({ collections: z.array(studioCollectionSchema), partial: z.boolean() });
export type StudioCollection = z.infer<typeof studioCollectionSchema>;

export function studioCollectionsForTemplate(collections: StudioCollection[], templateCode: string) {
  return collections.filter(({ pieces }) => pieces.some((piece) => piece.templateCode === templateCode));
}

export const studioAssetSchema = z.object({
  modelUrl: z.url(),
  gemstoneAnchors: z.array(gemstoneAnchorSchema).optional(),
  mappingVersion: z.string().optional(),
  gemstoneAnchorMetadata: gemstoneAnchorMetadataSchema.optional(),
});

export const studioRingSchema = studioAssetSchema.partial().extend({
  templateCode: storefrontTemplateCodeSchema,
  templateId: z.uuid(),
  name: z.string(),
  chapter: studioChapterSchema.optional(),
  defaultVariantId: z.uuid().nullable().optional(),
  variants: z.array(z.object({
    id: z.uuid(),
    materialName: z.string(),
    standardSize: z.number().positive(),
    minSize: z.number().positive(),
    maxSize: z.number().positive(),
    inStock: z.boolean().optional(),
  })),
  packages: z.array(publicRingPackageSchema),
  standardStones: z.array(gemstoneAppearanceSchema.extend({
    variantId: z.uuid(), optionId: z.uuid(), name: z.string(), slotNumber: z.int().nonnegative(),
    inStock: z.boolean().optional(),
  })).optional(),
  certifiedSlots: z.array(z.number().int()),
  requiredSlots: z.array(z.int().nonnegative()).optional(),
  certifiedOptions: z.array(gemstoneAppearanceSchema.extend({
    variantId: z.uuid(), slotNumber: z.int().nonnegative(), optionId: z.uuid(),
    name: z.string().optional(),
  })).optional(),
});
export type StudioRing = z.infer<typeof studioRingSchema>;

const studioQuotedGemstone = gemstoneChoiceSchema.extend({
  name: z.string().trim().min(1), price: z.number().positive(),
});
export const studioEstimateSchema = z.object({
  currency: z.literal("VND"),
  estimatedTotal: z.number().positive(),
  breakdown: z.object({
    baseBlankPrice: z.number().positive(), personalizationFee: z.number().nonnegative(), resizeFee: z.number().nonnegative(),
  }),
  gemstone: studioQuotedGemstone.optional(),
  gemstones: z.array(studioQuotedGemstone).max(gemstoneLimit).optional(),
  carePlan: retailCarePlanQuote.optional(),
});

function normalizeRingIds(values: readonly string[]) {
  return [...new Set(values.flatMap((value) => {
    const id = z.uuid().safeParse(value).data;
    return id ? [id.toLowerCase()] : [];
  }))];
}

export function studioCartDraftIds(values: readonly string[]) {
  return normalizeRingIds(values).slice(0, 2);
}

export function exactCheckoutDraftIds(values: readonly string[]) {
  if (values.length < 1 || values.length > 2) return [];
  const ids = normalizeRingIds(values);
  return ids.length === values.length ? ids : [];
}

export function studioCartHref(ids: readonly string[]) {
  const draftIds = studioCartDraftIds(ids);
  if (!draftIds.length) return "/cart";
  const query = new URLSearchParams(draftIds.map((id) => ["ring", id]));
  return `/cart?${query}`;
}

export function cartCheckoutHref(ids: readonly string[], resumeGuest = false, origin?: "studio") {
  const draftIds = exactCheckoutDraftIds(ids);
  if (!draftIds.length) return "/cart";
  const query = new URLSearchParams(draftIds.map((id) => ["ring", id]));
  if (resumeGuest) query.set("resume", "guest");
  if (origin) query.set("from", origin);
  return `/checkout?${query}`;
}

export function readStudioSelection(items: readonly { draftId: string }[], search = window.location.search) {
  return studioCartDraftIds(new URLSearchParams(search).getAll("ring"))
    .filter((id) => items.some(({ draftId }) => draftId === id));
}
