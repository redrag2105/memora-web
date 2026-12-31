import { z } from "zod";
import { cartDraftReturnDestination, exactOrderDraftIds } from "./order-selection.ts";
import { publicCatalogMaterialCodeSchema, publicRingPackageSchema, storefrontTemplateCodeSchema } from "./public-catalog.ts";
import { retailCarePlanQuote } from "./retail-care-plan.ts";
import { gemstoneAnchorMetadataSchema, gemstoneAnchorSchema, gemstoneAppearanceSchema } from "./gemstone-preview.ts";
import { certifiedPricePair, distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneLimit } from "./gemstone-selection.ts";
import { engravingAnchorSchema } from "./studio-engraving.ts";
import { presetStudioPath, presetStudioUrlLimit, safePresetStudioDestination } from "./preset-studio-handoff.ts";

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
  engravingAnchor: engravingAnchorSchema.nullable().optional(),
});

export const studioRingSchema = studioAssetSchema.partial().extend({
  templateCode: storefrontTemplateCodeSchema,
  templateId: z.uuid(),
  name: z.string(),
  chapter: studioChapterSchema.optional(),
  defaultVariantId: z.uuid().nullable().optional(),
  defaultPackage: publicRingPackageSchema.nullable().optional(),
  defaultStones: z.array(gemstoneChoiceSchema.refine(certifiedPricePair)).max(gemstoneLimit).refine(distinctGemstoneChoices).optional(),
  defaultSize: z.number().positive().nullable().optional(),
  defaultMemory: z.boolean().optional(),
  variants: z.array(z.object({
    id: z.uuid(),
    materialName: z.string(),
    materialCode: publicCatalogMaterialCodeSchema.optional(),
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
export type StudioRing = z.infer<typeof studioRingSchema> & {
  initialReview?: { version: 1; certificates: number[]; stonesUnverified?: true; sizeUnverified?: true };
};

const studioQuotedGemstone = gemstoneChoiceSchema.extend({
  name: z.string().trim().min(1), price: z.int().positive(),
}).refine(certifiedPricePair);
export const studioEstimateSchema = z.object({
  currency: z.literal("VND"),
  estimatedTotal: z.int().positive(),
  breakdown: z.object({
    baseBlankPrice: z.int().positive(), personalizationFee: z.int().nonnegative(), resizeFee: z.int().nonnegative(),
  }),
  gemstone: studioQuotedGemstone.optional(),
  gemstones: z.array(studioQuotedGemstone).max(gemstoneLimit).refine(distinctGemstoneChoices).optional(),
  carePlan: retailCarePlanQuote.optional(),
}).refine(({ gemstone, gemstones }) => !(gemstone && gemstones));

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
  return exactOrderDraftIds(values);
}

export function studioReturnDestination(input: string | null | undefined) {
  if (!input || input.length > presetStudioUrlLimit) return;
  const split = input.indexOf("?");
  if (split !== -1 && presetStudioPath.test(input.slice(0, split)) && new URLSearchParams(input.slice(split + 1)).has("preset")) {
    return safePresetStudioDestination(input, { saved: true });
  }
  if (!input || input.length > 256 || !/^\/design\/(?:edit\/)?[\da-f-]{36}(?:\?|$)/i.test(input)) return;
  const url = new URL(input, "https://memora.invalid");
  const draft = url.pathname.startsWith("/design/edit/");
  const id = z.uuid().safeParse(url.pathname.split("/").at(-1)).data;
  if (!id || url.hash) return;
  const params = new URLSearchParams();
  if (draft) {
    const scope = z.enum(["account", "guest"]).safeParse(url.searchParams.get("scope")).data;
    if (scope) params.set("scope", scope);
  } else {
    const chapter = studioChapterSchema.safeParse(url.searchParams.get("collection")).data;
    const material = publicCatalogMaterialCodeSchema.safeParse(url.searchParams.get("material")).data;
    if (chapter) params.set("collection", chapter);
    if (material) params.set("material", material);
  }
  return `${url.pathname}${params.size ? "?" + params : ""}`;
}

export function studioCartEditBack(input: string | null | undefined) {
  const cart = cartDraftReturnDestination(input ?? undefined);
  if (cart) return { href: cart, label: "Back to cart" };
  const from = studioReturnDestination(input);
  return from && !from.startsWith("/design/edit/")
    ? { href: `${from}${from.includes("?") ? "&" : "?"}resume=cart-edit`, label: "Back to Studio" }
    : { href: "/cart", label: "Back to cart" };
}

export function studioCartHref(ids: readonly string[], fromStudio?: string) {
  const draftIds = studioCartDraftIds(ids);
  const query = new URLSearchParams(draftIds.map((id) => ["ring", id]));
  const resume = studioReturnDestination(fromStudio);
  if (resume) query.set("studio", resume);
  return query.size ? `/cart?${query}` : "/cart";
}

export function cartSelectionHref(ids: readonly string[], fromStudio?: string) {
  const query = new URLSearchParams(exactOrderDraftIds(ids).map((id) => ["ring", id]));
  const resume = studioReturnDestination(fromStudio);
  if (resume) query.set("studio", resume);
  return query.size ? `/cart?${query}` : "/cart";
}

export function readCartSelection(items: readonly { draftId: string }[], search = window.location.search) {
  const owned = new Set(items.map(({ draftId }) => draftId));
  return exactOrderDraftIds(new URLSearchParams(search).getAll("ring")).filter((id) => owned.has(id));
}

export function cartCheckoutHref(ids: readonly string[], resumeGuest = false, origin?: "studio" | "designs") {
  if (origin && ids.length !== 1) return "/cart";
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
