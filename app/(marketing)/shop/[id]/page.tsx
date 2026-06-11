import { notFound } from "next/navigation";
import {
  getProductById,
  getProducts,
} from "@/server/queries/product-queries";
import {
  ProductDetailClient,
  SerializableProduct,
} from "@/components/shop/product-detail-client";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;

  // Fetch product from API
  const apiProduct = await getProductById(id);

  if (!apiProduct) {
    notFound();
  }

  // Parse specs_config
  const specsConfig = apiProduct.specs_config || {};

  // Convert specifications to Record<string, string> format
  let specifications: Record<string, string> = {};
  if (specsConfig.specifications) {
    if (
      typeof specsConfig.specifications === "object" &&
      !Array.isArray(specsConfig.specifications)
    ) {
      specifications = specsConfig.specifications;
    } else if (Array.isArray(specsConfig.specifications)) {
      specsConfig.specifications.forEach(
        (spec: { label: string; value: string }) => {
          specifications[spec.label] = spec.value;
        },
      );
    }
  }

  // Convert API product to SerializableProduct (no icon - will use default in client)
  const product: SerializableProduct = {
    id: apiProduct.id,
    name: apiProduct.name,
    subtitle: apiProduct.sku || "Premium Collection",
    description: apiProduct.description || "",
    longDescription:
      specsConfig.longDescription || apiProduct.description || "",
    price: Number(apiProduct.price) || 0,
    originalPrice: specsConfig.originalPrice
      ? Number(specsConfig.originalPrice)
      : undefined,
    image: apiProduct.image_url || "/images/placeholder.jpg",
    gallery:
      specsConfig.gallery ||
      (apiProduct.image_url ? [apiProduct.image_url] : []),
    badge: specsConfig.badge,
    category: specsConfig.category || "Orchid Care",
    rating: specsConfig.rating || 5,
    reviews: specsConfig.reviews || 0,
    features: specsConfig.features || [],
    specifications: specifications,
    components: specsConfig.components || [],
    stock: apiProduct.stock_quantity || 0,
    inStock: (apiProduct.stock_quantity || 0) > 0,
  };

  // Fetch related products
  const productsResponse = await getProducts();
  const allApiProducts = productsResponse.data || [];

  const relatedProducts: SerializableProduct[] = allApiProducts
    .filter((p) => p.id !== apiProduct.id)
    .slice(0, 3)
    .map((p) => {
      const pSpecs = p.specs_config || {};
      return {
        id: p.id,
        name: p.name,
        subtitle: p.sku || "Premium Collection",
        description: p.description || "",
        price: Number(p.price) || 0,
        image: p.image_url || "/images/placeholder.jpg",
        category: pSpecs.category || "Orchid Care",
        rating: pSpecs.rating || 5,
        reviews: pSpecs.reviews || 0,
        stock: p.stock_quantity || 0,
        inStock: (p.stock_quantity || 0) > 0,
      };
    });

  return (
    <main>
      <ProductDetailClient
        product={product}
        relatedProducts={relatedProducts}
      />
    </main>
  );
}
