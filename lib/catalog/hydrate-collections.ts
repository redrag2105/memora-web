import { cache } from "react";
import {
  collectionChapters,
  getCollectionChapterById,
  getProductEditorial,
  type CollectionProduct,
  type CollectionSlide,
} from "@/components/collection/collection-data";
import { listAllProducts } from "@/lib/catalog/products";
import { formatVND } from "@/lib/formatters";
import type { CatalogProduct } from "@/types/catalog";

/**
 * Hard mapping by DB material IDs so collection hydration does not depend on
 * material display names. Override via env if IDs differ by environment.
 */
const COLLECTION_MATERIAL_IDS: Record<string, string> = {
  aurelia:
    process.env.COLLECTION_MATERIAL_ID_AURELIA ??
    "6a43e49f-b7a4-4f40-8b17-061327110002",
  lavender:
    process.env.COLLECTION_MATERIAL_ID_LAVENDER ??
    "6a43e49f-b7a4-4f40-8b17-061327110001",
  nocturne:
    process.env.COLLECTION_MATERIAL_ID_NOCTURNE ??
    "6a43e49f-b7a4-4f40-8b17-061327110004",
  "rose-memory":
    process.env.COLLECTION_MATERIAL_ID_ROSE_MEMORY ??
    "6a43e49f-b7a4-4f40-8b17-061327110003",
};

function getCollectionMaterialId(collectionId: string): string | undefined {
  return COLLECTION_MATERIAL_IDS[collectionId];
}

async function fetchProductsByCollectionMaterialId(): Promise<
  Record<string, CatalogProduct[]>
> {
  const grouped = Object.fromEntries(
    collectionChapters.map((chapter) => [chapter.id, [] as CatalogProduct[]]),
  ) as Record<string, CatalogProduct[]>;

  await Promise.all(
    collectionChapters.map(async (chapter) => {
      const materialId = COLLECTION_MATERIAL_IDS[chapter.id];
      if (!materialId) {
        console.warn(
          `[catalog] Missing material ID mapping for collection ${chapter.id}`,
        );
        return;
      }

      try {
        grouped[chapter.id] = await listAllProducts({ materialId });
      } catch (error) {
        console.error(
          `[catalog] Failed to load products for ${chapter.id} (${materialId}):`,
          error,
        );
        grouped[chapter.id] = [];
      }
    }),
  );

  return grouped;
}

function resolveMetal(product: CatalogProduct): string {
  const materials = product.availableMaterials ?? [];
  const base =
    materials.find((m) => m.id === product.baseMaterialId) ?? materials[0];
  if (!base) return "Custom alloy";
  return base.purity?.trim() ? `${base.name} (${base.purity})` : base.name;
}

function parseRenderConfig(
  raw: unknown,
): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function resolveMaterialRender(product: CatalogProduct) {
  const materials = product.availableMaterials ?? [];
  const base =
    materials.find((m) => m.id === product.baseMaterialId) ?? materials[0];
  if (!base) return { metalColor: undefined, finishRoughness: undefined, finishMetalness: undefined };

  const render = parseRenderConfig(base.renderConfig);
  const metalColor =
    typeof render?.colorHex === "string" && render.colorHex.trim()
      ? render.colorHex.trim()
      : base.color?.startsWith("#")
        ? base.color
        : undefined;
  const finishRoughness =
    typeof render?.roughness === "number" ? render.roughness : undefined;
  const finishMetalness =
    typeof render?.metalness === "number" ? render.metalness : undefined;

  return { metalColor, finishRoughness, finishMetalness };
}

function resolveGemstoneRender(product: CatalogProduct) {
  const gemstone = (product.availableGemstones ?? []).find(
    (item) => item.isAvailable !== false,
  );
  if (!gemstone) return { stoneLabel: undefined, stoneColor: undefined };

  const render = parseRenderConfig(gemstone.renderConfig);
  const stoneColor =
    typeof render?.colorHex === "string" && render.colorHex.trim()
      ? render.colorHex.trim()
      : gemstone.color?.startsWith("#")
        ? gemstone.color
        : undefined;
  const stoneTransmission =
    typeof render?.transmission === "number" ? render.transmission : undefined;
  const stoneIor = typeof render?.ior === "number" ? render.ior : undefined;
  const stoneRoughness =
    typeof render?.roughness === "number" ? render.roughness : undefined;
  const stoneMetalness =
    typeof render?.metalness === "number" ? render.metalness : undefined;

  return {
    stoneLabel: gemstone.type,
    stoneColor,
    stoneTransmission,
    stoneIor,
    stoneRoughness,
    stoneMetalness,
  };
}

function resolveImage(
  product: CatalogProduct,
  fallback: string,
): string {
  return product.thumbnailUrl?.trim() || fallback;
}

function resolveGallery(
  product: CatalogProduct,
  fallback: string,
): string[] {
  const primary = resolveImage(product, fallback);
  return [primary];
}

export function mapCatalogProductToCollectionProduct(
  product: CatalogProduct,
  editorial: ReturnType<typeof getProductEditorial>,
  fallbackImage: string,
): CollectionProduct {
  const image = resolveImage(product, fallbackImage);
  const description =
    product.description?.trim() ||
    `${product.name} — made to order with biometric engraving.`;
  const { metalColor, finishRoughness, finishMetalness } =
    resolveMaterialRender(product);
  const {
    stoneLabel,
    stoneColor,
    stoneTransmission,
    stoneIor,
    stoneRoughness,
    stoneMetalness,
  } = resolveGemstoneRender(product);

  return {
    id: product.id,
    name: product.name,
    subtitle: editorial.subtitle,
    basePrice: product.basePrice,
    priceLabel: `From ${formatVND(product.basePrice)}`,
    metal: resolveMetal(product),
    image,
    objectPosition: editorial.objectPosition,
    studioProductId: product.id,
    model3dUrl: product.model3dUrl || undefined,
    metalColor,
    finishRoughness,
    finishMetalness,
    stoneLabel,
    stoneColor,
    stoneTransmission,
    stoneIor,
    stoneRoughness,
    stoneMetalness,
    leadTime: editorial.leadTime,
    widthRange: editorial.widthRange,
    engraving: editorial.engraving,
    finish: editorial.finish,
    description,
    story: editorial.story,
    gallery: resolveGallery(product, fallbackImage),
    craftBeats: editorial.craftBeats,
    memoryNote: editorial.memoryNote,
  };
}

export function hydrateSlidesWithProducts(
  groupedProducts: Record<string, CatalogProduct[]>,
): CollectionSlide[] {
  return collectionChapters.map((chapter) => {
    const chunk = groupedProducts[chapter.id] ?? [];
    const productsForChapter = chunk.map((product, slot) =>
      mapCatalogProductToCollectionProduct(
        product,
        getProductEditorial(chapter.id, slot),
        chapter.productImage,
      ),
    );

    return {
      ...chapter,
      products: productsForChapter,
    };
  });
}

function hydrateSingleCollectionSlide(
  collectionId: string,
  products: CatalogProduct[],
): CollectionSlide | undefined {
  const chapter = getCollectionChapterById(collectionId);
  if (!chapter) return undefined;

  return {
    ...chapter,
    products: products.map((product, slot) =>
      mapCatalogProductToCollectionProduct(
        product,
        getProductEditorial(chapter.id, slot),
        chapter.productImage,
      ),
    ),
  };
}

export const getHydratedCollectionSlides = cache(
  async (): Promise<CollectionSlide[]> => {
    try {
      const groupedProducts = await fetchProductsByCollectionMaterialId();
      return hydrateSlidesWithProducts(groupedProducts);
    } catch (error) {
      console.error("[catalog] Failed to load products for collections:", error);
      return collectionChapters.map((chapter) => ({
        ...chapter,
        products: [],
      }));
    }
  },
);

const getHydratedCollectionSlideByIdCached = cache(
  async (id: string): Promise<CollectionSlide | undefined> => {
    const materialId = getCollectionMaterialId(id);
    if (!materialId) {
      console.warn(`[catalog] Missing material ID for collection ${id}`);
      const chapter = getCollectionChapterById(id);
      if (!chapter) return undefined;
      return { ...chapter, products: [] };
    }

    try {
      const products = await listAllProducts({ materialId });
      return hydrateSingleCollectionSlide(id, products);
    } catch (error) {
      console.error(
        `[catalog] Failed to load products for collection ${id} (${materialId}):`,
        error,
      );
      const chapter = getCollectionChapterById(id);
      if (!chapter) return undefined;
      return { ...chapter, products: [] };
    }
  },
);

export async function getHydratedCollectionSlideById(
  id: string,
): Promise<CollectionSlide | undefined> {
  return getHydratedCollectionSlideByIdCached(id);
}

export async function getHydratedCollectionProductContext(
  collectionId: string,
  productId: string,
) {
  const slide = await getHydratedCollectionSlideById(collectionId);
  if (!slide) return undefined;

  const product = slide.products.find((item) => item.id === productId);
  if (!product) return undefined;

  const siblings = slide.products.filter((item) => item.id !== productId);
  return { slide, product, siblings };
}

export async function getAllHydratedCollectionProductParams(): Promise<
  { id: string; productId: string }[]
> {
  const slides = await getHydratedCollectionSlides();
  return slides.flatMap((slide) =>
    slide.products.map((product) => ({
      id: slide.id,
      productId: product.id,
    })),
  );
}

export function getCollectionChapterOrThrow(id: string) {
  const chapter = getCollectionChapterById(id);
  if (!chapter) return undefined;
  return chapter;
}
