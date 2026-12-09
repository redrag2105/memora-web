import { z } from "zod";
import { publicCatalogMaterialCodeSchema, publicRingPackageSchema, storefrontTemplateCodeSchema } from "./public-catalog.ts";
import { retailCarePlanQuote } from "./retail-care-plan.ts";

export const studioChapters = ["aurelia", "rose-memory", "nocturne"] as const;
export const studioChapterSchema = z.enum(studioChapters);
export type StudioChapter = z.infer<typeof studioChapterSchema>;

export const studioPieceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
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

export const studioRingSchema = z.object({
  templateCode: storefrontTemplateCodeSchema,
  templateId: z.uuid(),
  name: z.string(),
  chapter: studioChapterSchema.optional(),
  modelUrl: z.string().optional(),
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
  standardStone: z.object({
    variantId: z.uuid(), optionId: z.uuid(), name: z.string(), slotNumber: z.number().int(),
    targetSize: z.number(), personalizationPackage: publicRingPackageSchema,
  }).optional(),
  standardStones: z.array(z.object({
    variantId: z.uuid(), optionId: z.uuid(), name: z.string(), slotNumber: z.int().nonnegative(),
    inStock: z.boolean().optional(),
  })).optional(),
  certifiedSlots: z.array(z.number().int()),
});
export type StudioRing = z.infer<typeof studioRingSchema>;

export const studioEstimateSchema = z.object({
  currency: z.literal("VND"),
  estimatedTotal: z.number().positive(),
  breakdown: z.object({
    baseBlankPrice: z.number().positive(), personalizationFee: z.number().nonnegative(), resizeFee: z.number().nonnegative(),
  }),
  gemstone: z.object({
    optionId: z.uuid(), name: z.string().trim().min(1), slotNumber: z.number().int().nonnegative(), price: z.number().positive(),
    certifiedGemstoneId: z.uuid().optional(), priceVersionId: z.uuid().optional(),
  }).optional(),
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
