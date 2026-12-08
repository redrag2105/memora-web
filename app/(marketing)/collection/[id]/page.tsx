import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCollectionChapterById } from "@/components/collection/collection-data";
import { CollectionDetailPage } from "@/components/collection/product/collection-detail-page";
import { loadPublishedCollection } from "@/server/catalog/published-ring";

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

  const published = await loadPublishedCollection(id);
  return <CollectionDetailPage slide={chapter} published={published} />;
}
