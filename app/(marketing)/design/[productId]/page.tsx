import { notFound } from "next/navigation";
import { PublishedRingDesigner } from "@/components/shop/designer/published-ring-designer";
import {
  publicCatalogMaterialCodeSchema, publicRingTemplateIdSchema,
} from "@/lib/catalog/public-catalog";
import { studioChapterSchema } from "@/lib/catalog/studio-retail";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadStudioRing } from "@/server/catalog/published-ring";

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
  searchParams: Promise<{ collection?: string; material?: string; variant?: string }>;
};

export default async function DesignProductPage({
  params,
  searchParams,
}: DesignProductPageProps) {
  const { productId } = await params;
  if (!publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const query = await searchParams;
  const material = publicCatalogMaterialCodeSchema.safeParse(query.material).data;
  const variant = publicRingTemplateIdSchema.safeParse(query.variant).data?.toLowerCase();
  const chapter = studioChapterSchema.safeParse(query.collection).data;
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = chapter ? await loadPublishedCollectionPieceMaterial(chapter, ring) : null;
  if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection && collection.state !== "ready") notFound();
  const selectedMaterial = material ?? collection?.material.materialCode;
  const studioRing = await loadStudioRing(ring, chapter, selectedMaterial, { skipModel: true });
  if (!selectedMaterial && variant && studioRing.variants.some(({ id }) => id === variant)) studioRing.defaultVariantId = variant;
  return <PublishedRingDesigner key={`${ring.id}:${material ?? ""}:${chapter ?? ""}:${variant ?? ""}`}
    collectionHref={chapter ? `/collection/${chapter}#pieces` : "/collection"}
    initialRing={studioRing}
  />;
}
