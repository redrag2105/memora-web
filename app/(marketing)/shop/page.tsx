import { Product, SerializableProduct } from "@/types/product-types";
import { ShopClientWrapper } from "@/components/shop/shop-client-wrapper";
import { Suspense } from "react";
import { ProductGridLoading } from "@/components/shop/product-grid-loading";
import { ProductGridData } from "@/components/shop/product-grid-data";

export const dynamic = "force-dynamic";

export function adaptApiProducts(apiProducts: Product[]): SerializableProduct[] {
  return apiProducts.map((p) => ({
    id: p.id,
    name: p.name,
    subtitle: p.sku,
    price: Number(p.price),
    description: p.description || "",
    image: p.image_url || "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800",
    features: [],
    badge: p.is_published ? undefined : "DRAFT",
    stock: p.stock_quantity,
  }));
}

export default function ShopPage() {
  return (
    <ShopClientWrapper>
      <Suspense fallback={<ProductGridLoading />}>
        <ProductGridData />
      </Suspense>
    </ShopClientWrapper>
  );
}
