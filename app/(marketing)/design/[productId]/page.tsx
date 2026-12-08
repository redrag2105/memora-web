import { RingStudioPage } from "@/components/shop";
import { getProductById as getMockProductById } from "@/components/shop/product-data";
import { getProductById } from "@/lib/catalog/products";

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
};

export default async function DesignProductPage({
  params,
}: DesignProductPageProps) {
  const { productId } = await params;
  const catalogProduct = await getProductById(productId);

  if (catalogProduct) {
    return (
      <RingStudioPage
        productId={catalogProduct.id}
        productName={catalogProduct.name}
        basePrice={catalogProduct.basePrice}
        model3dUrl={catalogProduct.model3dUrl || undefined}
        baseMaterialId={catalogProduct.baseMaterialId || undefined}
        availableMaterials={catalogProduct.availableMaterials ?? []}
        availableGemstones={catalogProduct.availableGemstones ?? []}
      />
    );
  }

  const mock = getMockProductById(productId);
  if (mock) {
    return (
      <RingStudioPage
        productId={mock.id}
        productName={mock.name}
        basePrice={mock.price}
      />
    );
  }

  return <RingStudioPage productId={productId} />;
}
