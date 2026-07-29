import { notFound, redirect } from "next/navigation";
import { getHydratedCollectionSlides } from "@/lib/catalog/hydrate-collections";
import { getProductById } from "@/lib/catalog/products";

type PageProps = {
  params: Promise<{ productId: string }>;
};

/**
 * Resolver route: the AI chat only knows a product id, but the detail page
 * lives at /collection/[id]/[productId]. Find the collection that contains
 * the product and redirect there; fall back to the design studio.
 */
export default async function ProductRedirectRoute({ params }: PageProps) {
  const { productId } = await params;

  const slides = await getHydratedCollectionSlides();
  const slide = slides.find((item) =>
    item.products.some((product) => product.id === productId),
  );
  if (slide) {
    redirect(`/collection/${slide.id}/${productId}`);
  }

  const product = await getProductById(productId);
  if (product) {
    redirect(`/design/${productId}`);
  }

  notFound();
}
