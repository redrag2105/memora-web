import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCollectionChapterById } from "@/components/collection/collection-data";
import { CollectionDetailPage } from "@/components/collection/product/collection-detail-page";
import { getHydratedCollectionSlideById } from "@/lib/catalog/hydrate-collections";
import { readPublishedCollectionPieces } from "@/lib/catalog/published-collection";
import { isProductionDeployment } from "@/lib/deployment-config";
import { readMemoraPublicApi } from "@/lib/memora-public-api";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const slide = getCollectionChapterById(id);
  if (!slide) {
    return { title: "Collection — Memora" };
  }

  return {
    title: `${slide.title} Collection — Memora`,
    description: slide.description,
  };
}

export default async function CollectionDetailRoute({ params }: PageProps) {
  const { id } = await params;
  const chapter = getCollectionChapterById(id);
  if (!chapter) notFound();

  const published = await readPublishedCollectionPieces(id, readMemoraPublicApi);
  if (published.state === "unmapped" && !isProductionDeployment()) {
    const slide = await getHydratedCollectionSlideById(id);
    if (slide) return <CollectionDetailPage slide={slide} />;
  }

  return <CollectionDetailPage slide={{ ...chapter, products: [] }} published={published} />;
}
