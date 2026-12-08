import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getCollectionChapterById, type CollectionProduct } from "@/components/collection/collection-data";
import { ProductDetailPage } from "@/components/collection/product/product-detail-page";
import {
  publicCatalogMaterialCodeSchema,
  publicRingGallery,
  publicRingPackageNames,
  publicRingTemplateIdSchema,
  readPublicRingSpecificationView,
  type PublicRingTemplate,
} from "@/lib/catalog/public-catalog";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";
import { loadPublishedCollection, loadPublishedRing, loadPublishedRingModel } from "@/server/catalog/published-ring";

type PageProps = {
  params: Promise<{ id: string; productId: string }>;
  searchParams: Promise<{ material?: string | string[] }>;
};

export const dynamic = "force-dynamic";

const loadPiece = cache(async (id: string, productId: string) => {
  const chapter = getCollectionChapterById(id);
  if (!chapter) return undefined;
  const [collection, ring] = await Promise.all([loadPublishedCollection(id), loadPublishedRing(productId)]);
  if (collection.state === "unavailable") throw new Error("Published collection unavailable");
  if (!ring || collection.state !== "ready" || !collection.matches.some(({ id }) => id === ring.id)) return undefined;
  return { chapter, collection, ring };
});

function collectionProduct(ring: PublicRingTemplate, metal: string): CollectionProduct {
  const gallery = publicRingGallery(ring);
  return {
    id: ring.id, studioProductId: ring.id, name: ring.name, description: ring.description,
    metal, gallery, image: gallery[0] ?? "",
    subtitle: "", basePrice: 0, priceLabel: "", widthRange: "", finish: "",
    engraving: "", leadTime: "", story: ["", ""], craftBeats: [], memoryNote: "",
  };
}

export async function generateMetadata({
  params,
}: Pick<PageProps, "params">): Promise<Metadata> {
  const { id, productId } = await params;
  if (!publicRingTemplateIdSchema.safeParse(productId).success) return { title: "Product — Memora" };
  const published = await loadPiece(id, productId);
  return published
    ? { title: `${published.ring.name} — ${published.chapter.title} | Memora`, description: published.ring.description }
    : { title: "Product — Memora" };
}

export default async function CollectionProductDetailRoute({
  params,
  searchParams,
}: PageProps) {
  const { id, productId } = await params;
  if (!getCollectionChapterById(id) || !publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const requested = publicCatalogMaterialCodeSchema.safeParse((await searchParams).material).data;
  const piece = loadPiece(id, productId);
  const ringRead = loadPublishedRing(productId);
  const model = ringRead.then((ring) => ring && loadPublishedRingModel(ring));
  const specifications = ringRead.then((ring) => ring && readPublicRingSpecificationView(ring, readCachedMemoraCatalog));
  const [ctx, model3dUrl, view] = await Promise.all([piece, model, specifications]);
  if (!ctx) notFound();
  const { collection, ring, chapter } = ctx;
  const material = collection.material;
  const detail = view?.state === "complete" ? view.specifications : undefined;
  const materials = detail?.materials.flatMap((option) => option.materialCode ? [{
    code: option.materialCode,
    name: option.name,
    sizes: option.standardSizes.join(", "),
    resize: option.resizeRanges.filter(({ minSize, maxSize }) => minSize !== maxSize)
      .map(({ minSize, maxSize }) => `${minSize}–${maxSize}`).join(", "),
  }] : []) ?? [];
  const initialMaterial = materials.find(({ code }) => code === requested)
    ?? materials.find(({ code }) => code === material.materialCode)
    ?? materials[0]
    ?? { code: material.materialCode, name: material.name };
  const specs = [];
  if (detail?.packages.length) specs.push({
      label: "Personalization", value: detail.packages.map((kind) => publicRingPackageNames[kind]).join(", "),
  });
  if (view && view.state !== "unavailable") {
    const slots = view.state === "complete" ? view.specifications.slots : view.slots;
    const required = slots.filter(({ isRequired }) => isRequired).length;
    specs.push({ label: "Gemstone slots", value: slots.length
      ? `${slots.length} · ${required ? `${required} required` : "Optional"}` : "None" });
  }
  const products = collection.matches.map((ring) => collectionProduct(ring, material.name));
  return <ProductDetailPage
    key={`${ring.id}:${initialMaterial.code}`}
    slide={{ ...chapter, products }}
    product={{ ...collectionProduct(ring, initialMaterial.name), model3dUrl }}
    siblings={products.filter(({ id }) => id !== ring.id)}
    published={{ initialMaterial, materials, specs }}
  />;
}
