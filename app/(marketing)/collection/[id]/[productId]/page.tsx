import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllCollectionProductParams,
  getCollectionProductContext,
} from "@/components/collection/collection-data";
import { ProductDetailPage } from "@/components/collection/product/product-detail-page";

type PageProps = {
  params: Promise<{ id: string; productId: string }>;
};

export function generateStaticParams() {
  return getAllCollectionProductParams();
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id, productId } = await params;
  const ctx = getCollectionProductContext(id, productId);
  if (!ctx) {
    return { title: "Product — BioRing" };
  }

  return {
    title: `${ctx.product.name} — ${ctx.slide.title} | BioRing`,
    description: ctx.product.description,
  };
}

export default async function CollectionProductDetailRoute({
  params,
}: PageProps) {
  const { id, productId } = await params;
  const ctx = getCollectionProductContext(id, productId);
  if (!ctx) notFound();

  return (
    <ProductDetailPage
      slide={ctx.slide}
      product={ctx.product}
      siblings={ctx.siblings}
    />
  );
}
