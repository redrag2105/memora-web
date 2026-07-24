import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllCollectionIds,
  getCollectionSlideById,
} from "@/components/collection/collection-data";
import { CollectionDetailPage } from "@/components/collection/product/collection-detail-page";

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
  const slide = getCollectionSlideById(id);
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
  const slide = getCollectionSlideById(id);
  if (!slide) notFound();

  return <CollectionDetailPage slide={slide} />;
}
