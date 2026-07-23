import { RingStudioHub, products } from "@/components/shop";

export default function DesignPage() {
  const hubProducts = products.map((product) => ({
    id: product.id,
    name: product.name,
    subtitle: product.subtitle,
    image: product.image,
    price: product.price,
  }));

  return <RingStudioHub products={hubProducts} />;
}
