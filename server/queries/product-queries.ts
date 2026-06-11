import { fetchClient } from "@/lib/api-client";
import { Product, ProductListResponse } from "@/types/product-types";

interface GetProductsParams {
  page?: number;
  limit?: number;
  is_published?: boolean;
}

// API response format from backend
interface ApiResponse {
  statusCode: number;
  message: string;
  data: {
    products: Product[];
    meta?: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
}

/**
 * Get all products with optional pagination and filters
 */
export async function getProducts(
  params: GetProductsParams = {},
): Promise<ProductListResponse> {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.append("page", params.page.toString());
  if (params.limit) searchParams.append("limit", params.limit.toString());
  if (params.is_published !== undefined) {
    searchParams.append("is_published", params.is_published.toString());
  }

  const queryString = searchParams.toString();
  const endpoint = queryString ? `/products?${queryString}` : "/products";

  try {
    const response = await fetchClient<ApiResponse | Product[]>(endpoint, {
      next: { tags: ["products"] },
    });

    // Handle array response directly
    if (Array.isArray(response)) {
      return { data: response, meta: undefined };
    }

    // Handle nested response: { statusCode, message, data: { products: [...] } }
    if (response && typeof response === "object" && "data" in response) {
      const apiResponse = response as ApiResponse;
      if (apiResponse.data && "products" in apiResponse.data) {
        return {
          data: apiResponse.data.products,
          meta: apiResponse.data.meta,
        };
      }
      // If data is directly an array
      if (Array.isArray(apiResponse.data)) {
        return {
          data: apiResponse.data as unknown as Product[],
          meta: undefined,
        };
      }
    }

    // Fallback: empty
    return { data: [], meta: undefined };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes("Not Found")) {
      return { data: [], meta: undefined };
    }
    throw error;
  }
}

/**
 * Get published products only (for shop page)
 */
export async function getPublishedProducts(page = 1, limit = 12) {
  return getProducts({ page, limit, is_published: true });
}

// API response format for single product
interface SingleProductApiResponse {
  statusCode: number;
  message: string;
  data: Product;
}

/**
 * Get a single product by ID
 */
export async function getProductById(id: string): Promise<Product | null> {
  try {
    const response = await fetchClient<SingleProductApiResponse | Product>(
      `/products/${id}`,
      {
        next: { tags: ["products", `product-${id}`] },
      },
    );

    // Handle nested response: { statusCode, message, data: {...} }
    if (
      response &&
      typeof response === "object" &&
      "data" in response &&
      "statusCode" in response
    ) {
      const apiResponse = response as SingleProductApiResponse;
      return apiResponse.data;
    }

    // Handle direct product response
    if (response && typeof response === "object" && "id" in response) {
      return response as Product;
    }

    return null;
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes("Not Found")) {
      return null;
    }
    throw error;
  }
}
