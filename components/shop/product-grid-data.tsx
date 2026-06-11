import { getProducts } from "@/server/queries/product-queries";
import { ProductGrid } from "./product-grid";
import { adaptApiProducts } from "@/app/(marketing)/shop/page";
import { ProductGridError } from "./product-grid-error";
import { SerializableProduct } from "@/types/product-types";

export async function ProductGridData() {
  let products: SerializableProduct[] = [];
  let hasError = false;

  try {
    const response = await getProducts();
    products = adaptApiProducts(response.data || []);
  } catch (error) {
    console.error("Failed to fetch products for grid:", error);
    hasError = true;
  }

  if (hasError) {
    return <ProductGridError />;
  }

  return <ProductGrid products={products} />;
}