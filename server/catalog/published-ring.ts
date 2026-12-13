import "server-only";
import { cache } from "react";
import {
  publicRingGallery,
  readPublicRingModel,
  readPublicRingSpecificationView,
  readPublicRingTemplate,
  storefrontTemplateCodeSchema,
  type PublicCatalogMaterial,
  type PublicRingTemplate,
} from "@/lib/catalog/public-catalog";
import { readPublishedCollectionPieceMaterial, readPublishedCollectionPieces } from "@/lib/catalog/published-collection";
import { MemoraPublicApiError, readCachedMemoraCatalog, readMemoraPublicApi } from "@/lib/memora-public-api";
import { optionalCertifiedSlots } from "@/lib/catalog/public-certified-stones";
import { studioChapters, type StudioChapter, type StudioCollection, type StudioRing } from "@/lib/catalog/studio-retail";
import { getCollectionChapterById } from "@/components/collection/collection-data";

export const readPublishedCatalog = cache(readCachedMemoraCatalog);

export const loadPublishedCollection = cache((id: string) =>
  readPublishedCollectionPieces(id, readPublishedCatalog),
);
export const loadPublishedCollectionPieceMaterial = cache((id: string, ring: PublicRingTemplate) =>
  readPublishedCollectionPieceMaterial(id, ring, readCachedMemoraCatalog));

export const loadPublishedRing = cache(async (id: string) => {
  try {
    return await readPublicRingTemplate(id.toLowerCase(), readCachedMemoraCatalog);
  } catch (error) {
    if (error instanceof MemoraPublicApiError && error.status === 404) return undefined;
    throw error;
  }
});

export const loadPublishedRingAsset = cache((ring: PublicRingTemplate) => {
  return readPublicRingModel(ring, readCachedMemoraCatalog).catch(() => undefined);
});
export const refreshPublishedRingAsset = (ring: PublicRingTemplate) => readPublicRingModel(ring, readMemoraPublicApi);
export async function loadPublishedRingModel(ring: PublicRingTemplate) {
  return (await loadPublishedRingAsset(ring))?.modelUrl;
}

export async function loadStudioRing(
  ring: PublicRingTemplate, chapter?: StudioChapter, material?: PublicCatalogMaterial["materialCode"],
  options: { skipModel?: boolean; fresh?: boolean } = {},
): Promise<StudioRing> {
  const [view, asset] = await Promise.all([
    readPublicRingSpecificationView(ring, options.fresh ? readMemoraPublicApi : readCachedMemoraCatalog, material,
      { includeRequiredGemstones: true }),
    options.skipModel ? undefined : loadPublishedRingAsset(ring),
  ]);
  const specs = view.state === "complete" ? view.specifications : undefined;
  const variants = specs?.estimateVariants ?? [];
  return {
    templateCode: storefrontTemplateCodeSchema.parse(ring.templateCode), templateId: ring.id, name: ring.name, chapter,
    ...asset, variants, packages: specs?.packages ?? [],
    defaultVariantId: material ? variants.find(({ id }) => id === specs?.preferredEstimateVariantId)?.id ?? variants[0]?.id ?? null : undefined,
    standardStones: specs?.standardStones,
    certifiedSlots: specs ? optionalCertifiedSlots(specs.slots, { includeRequired: true }) : [],
    requiredSlots: specs?.slots.filter(({ isRequired }) => isRequired).map(({ slotNumber }) => slotNumber),
    certifiedOptions: specs?.gemstoneCompatibility.state === "complete"
      ? specs.gemstoneCompatibility.stones.flatMap(({ isCertified, inStock, ...stone }) =>
        isCertified && inStock !== false ? [stone] : [])
      : undefined,
  };
}

export async function loadStudioCollections(chapter?: StudioChapter) {
  const pending = new Map<string, Promise<unknown>>();
  function read(path: string) {
    const previous = pending.get(path);
    if (previous) return previous;
    const response = readCachedMemoraCatalog(path);
    pending.set(path, response);
    return response;
  }
  const outcomes = await Promise.allSettled((chapter ? [chapter] : studioChapters).map(async (id) => {
    const result = await readPublishedCollectionPieces(id, read);
    if (result.state === "unmapped") return null;
    if (result.state !== "ready" || (!result.matches.length && result.uncheckedCount)) {
      throw new Error("Published pieces are temporarily unavailable");
    }
    const collection: StudioCollection = {
      id, name: getCollectionChapterById(id)?.title ?? result.material.name, material: result.material.materialCode,
      pieces: result.matches.map((ring) => ({
        id: ring.id, name: ring.name, templateCode: storefrontTemplateCodeSchema.safeParse(ring.templateCode).data,
        image: publicRingGallery(ring)[0],
      })),
    };
    return { collection, incomplete: result.uncheckedCount > 0 };
  }));
  const collections = outcomes.flatMap((outcome) => outcome.status === "fulfilled" && outcome.value ? [outcome.value.collection] : []);
  const partial = outcomes.some((outcome) => outcome.status === "rejected" || outcome.value?.incomplete);
  if (!collections.length && partial) throw new Error("Published pieces are temporarily unavailable");
  return { collections, partial };
}
