import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllCollectionIds } from "@/components/collection/collection-data";
import { CollectionDetailPage } from "@/components/collection/product/collection-detail-page";
import { getHydratedCollectionSlideById } from "@/lib/catalog/hydrate-collections";

type PageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return getAllCollectionIds().map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const slide = await getHydratedCollectionSlideById(id);
  if (!slide) {
    return { title: "Collection — BioRing" };
  }

  return {
    title: `${slide.title} Collection — BioRing`,
    description: slide.description,
  };
}

export default async function CollectionDetailRoute({ params }: PageProps) {
  const { id } = await params;
  const slide = await getHydratedCollectionSlideById(id);
  if (!slide) notFound();

  return <CollectionDetailPage slide={slide} />;
}
