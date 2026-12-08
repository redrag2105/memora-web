import type {
  CatalogProduct,
  CatalogProductsPage,
  ListProductsParams,
} from "@/types/catalog";
import {
  getPrototypeProduct,
  listPrototypeProducts,
} from "@/lib/prototype/catalog";

/** Prototype catalog. Kept async so a future API repository can replace it. */
export async function listProducts(
  params: ListProductsParams = {},
): Promise<CatalogProductsPage> {
  return listPrototypeProducts({ page: 1, limit: 100, ...params });
}

/** Prototype product lookup. */
export async function getProductById(
  id: string,
): Promise<CatalogProduct | null> {
  return getPrototypeProduct(id);
}

/** Fetch every active product across pages (capped for safety). */
export async function listAllProducts(
  params: Omit<ListProductsParams, "page" | "limit"> = {},
): Promise<CatalogProduct[]> {
  const limit = 50;
  const first = await listProducts({ ...params, page: 1, limit });
  const products = [...first.products];
  const totalPages = Math.max(1, Math.ceil(first.total / limit));

  for (let page = 2; page <= totalPages && page <= 20; page++) {
    const next = await listProducts({ ...params, page, limit });
    products.push(...next.products);
  }

  return products;
}
