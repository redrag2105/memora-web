import { products } from "@/components/shop/product-data";
import { RingStudioHub } from "@/components/shop/ring-studio-page";

export default function RingStudioHubPage() {
  const ringProducts = products
    .filter((p) => p.id !== "4")
    .map(({ id, name, subtitle, image, price }) => ({
      id,
      name,
      subtitle,
      image,
      price,
    }));

  return <RingStudioHub products={ringProducts} />;
}
