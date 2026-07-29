import { fetchClient, type FetchClientOptions } from "@/lib/api-client";
import type {
  ApiSuccessResponse,
  CatalogProduct,
  CatalogProductsPage,
  ListProductsParams,
} from "@/types/catalog";

const CATALOG_FETCH_INIT = {
  next: { revalidate: 60 },
  withAuthToken: false,
} as FetchClientOptions;

function buildQuery(params: ListProductsParams = {}): string {
  const search = new URLSearchParams();
  if (params.page != null) search.set("page", String(params.page));
  if (params.limit != null) search.set("limit", String(params.limit));
  if (params.materialId) search.set("materialId", params.materialId);
  if (params.maxPrice != null) search.set("maxPrice", String(params.maxPrice));
  if (params.search) search.set("search", params.search);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/** GET /api/v1/products — `API_BASE_URL` already includes `/api/v1`. */
export async function listProducts(
  params: ListProductsParams = {},
): Promise<CatalogProductsPage> {
  const response = await fetchClient<ApiSuccessResponse<CatalogProductsPage>>(
    `/products${buildQuery({ page: 1, limit: 100, ...params })}`,
    CATALOG_FETCH_INIT,
  );
  return response.data;
}

/** GET /api/v1/products/:id */
export async function getProductById(
  id: string,
): Promise<CatalogProduct | null> {
  try {
    const response = await fetchClient<
      ApiSuccessResponse<{ product: CatalogProduct }>
    >(`/products/${id}`, CATALOG_FETCH_INIT);
    return response.data.product;
  } catch {
    return null;
  }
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
