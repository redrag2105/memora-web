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

const MIN_PER_COLLECTION = 3;
const MAX_PER_COLLECTION = 4;

/** Split catalog products evenly across chapters (≈3–4 each). */
export function distributeProducts<T>(
  items: T[],
  bucketCount: number,
): T[][] {
  if (bucketCount <= 0) return [];
  if (items.length === 0) return Array.from({ length: bucketCount }, () => []);

  const buckets: T[][] = Array.from({ length: bucketCount }, () => []);
  const maxTotal = bucketCount * MAX_PER_COLLECTION;
  const pool = items.slice(0, maxTotal);

  // Prefer filling each bucket toward 3–4 before overflowing leftovers.
  const base = Math.min(
    MAX_PER_COLLECTION,
    Math.max(MIN_PER_COLLECTION, Math.floor(pool.length / bucketCount) || MIN_PER_COLLECTION),
  );

  let cursor = 0;
  for (let i = 0; i < bucketCount; i++) {
    const remainingBuckets = bucketCount - i;
    const remainingItems = pool.length - cursor;
    const take = Math.min(
      MAX_PER_COLLECTION,
      Math.max(
        0,
        Math.min(base, Math.ceil(remainingItems / remainingBuckets)),
      ),
    );
    buckets[i] = pool.slice(cursor, cursor + take);
    cursor += take;
  }

  // Distribute any leftover items (up to max per bucket).
  while (cursor < pool.length) {
    let placed = false;
    for (let i = 0; i < bucketCount && cursor < pool.length; i++) {
      if (buckets[i].length < MAX_PER_COLLECTION) {
        buckets[i].push(pool[cursor++]);
        placed = true;
      }
    }
    if (!placed) break;
  }

  return buckets;
}

function resolveMetal(product: CatalogProduct): string {
  const materials = product.availableMaterials ?? [];
  const base =
    materials.find((m) => m.id === product.baseMaterialId) ?? materials[0];
  if (!base) return "Custom alloy";
  return base.name;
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
  products: CatalogProduct[],
): CollectionSlide[] {
  const buckets = distributeProducts(products, collectionChapters.length);

  return collectionChapters.map((chapter, index) => {
    const chunk = buckets[index] ?? [];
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

export const getHydratedCollectionSlides = cache(
  async (): Promise<CollectionSlide[]> => {
    try {
      const products = await listAllProducts();
      return hydrateSlidesWithProducts(products);
    } catch (error) {
      console.error("[catalog] Failed to load products for collections:", error);
      return collectionChapters.map((chapter) => ({
        ...chapter,
        products: [],
      }));
    }
  },
);

export async function getHydratedCollectionSlideById(
  id: string,
): Promise<CollectionSlide | undefined> {
  const slides = await getHydratedCollectionSlides();
  return slides.find((slide) => slide.id === id);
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
