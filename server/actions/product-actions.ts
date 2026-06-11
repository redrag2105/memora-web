"use server";

import { z } from "zod";

import { actionClient } from "@/lib/safe-action";
import { fetchClient } from "@/lib/api-client";
import { revalidateTag } from "next/cache";
import { Product } from "@/types/product-types";
import {
  createProductSchema,
  updateProductSchema,
  deleteProductSchema,
  togglePublishSchema,
} from "@/schemas/product-schemas";

// ============ Actions ============

/**
 * Get all products (with high limit for MVP client sorting)
 */
export const getProductsAction = actionClient
  .action(async () => {
    const response = await fetchClient<any>("/products?limit=1000", {
      method: "GET",
      next: { tags: ["products"] },
    });

    // Unwrap data wrapper from API response structure { statusCode, message, data: {...} }
    const unwrapped = response?.data || response;
    const products = Array.isArray(unwrapped) ? unwrapped : unwrapped?.products || [];
    const meta = Array.isArray(unwrapped)
      ? undefined
      : {
          page: unwrapped?.page,
          limit: unwrapped?.limit,
          total: unwrapped?.total,
          totalPages: unwrapped?.totalPages,
        };

    return {
      success: true,
      data: products,
      meta,
    };
  });

/**
 * Create a new product
 */
export const createProductAction = actionClient
  .schema(createProductSchema)
  .action(async ({ parsedInput }) => {
    const apiPayload: Record<string, any> = {
      sku: parsedInput.sku,
      name: parsedInput.name,
      description: parsedInput.description,
      price: parsedInput.price,
      is_published: false,
      specs_config: parsedInput.specs_config,
      image_url: parsedInput.image_url || 'https://via.placeholder.com/400x200',
    };

    // Backend DTO currently uses IsPositive for stock_quantity, so avoid sending 0 explicitly.
    if (typeof parsedInput.stock_quantity === "number" && parsedInput.stock_quantity > 0) {
      apiPayload.stock_quantity = parsedInput.stock_quantity;
    }

    const product = await fetchClient<Product>("/products", {
      method: "POST",
      body: JSON.stringify(apiPayload),
    });

    revalidateTag("products", "default");

    return {
      success: true,
      message: "Product created successfully!",
      data: product,
    };
  });

/**
 * Update an existing product
 */
export const updateProductAction = actionClient
  .schema(updateProductSchema)
  .action(async ({ parsedInput: { id, data } }) => {
    // Do not regenerate SKU on update — the existing SKU already belongs to this product.
    // Sending a new SKU derived from specs would collide with other products sharing the same config.
    const { sku: _sku, ...payload } = data as any;

    const product = await fetchClient<Product>(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    revalidateTag("products", "default");
    revalidateTag(`product-${id}`, "default");

    return {
      success: true,
      message: "Product updated successfully!",
      data: product,
    };
  });

/**
 * Delete a product
 */
export const deleteProductAction = actionClient
  .inputSchema(deleteProductSchema)
  .action(async ({ parsedInput: { id } }) => {
    await fetchClient(`/products/${id}`, {
      method: "DELETE",
    });

    revalidateTag("products", "default");

    return {
      success: true,
      message: "Product deleted successfully!",
    };
  });

/**
 * Toggle product publish status
 */
export const toggleProductPublishAction = actionClient
  .inputSchema(togglePublishSchema)
  .action(async ({ parsedInput: { id, is_published } }) => {
    await fetchClient(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify({ is_published }),
    });

    revalidateTag("products", "default");
    revalidateTag(`product-${id}`, "default");

    return {
      success: true,
      message: `Product ${is_published ? "published" : "unpublished"} successfully!`,
    };
  });

/**
 * Add a new batch of devices (stock) for a product
 */
const addStockSchema = z.object({ productId: z.string(), quantity: z.number().min(1), secretKey: z.string().optional() });

export const addStockAction = actionClient.schema(addStockSchema)
  .action(async ({ parsedInput }) => {
    // This action will call the backend endpoint to create device entries.
    // The backend will handle creating `quantity` number of devices,
    // copying `specs_config` to `hardware_config`, and generating serial numbers.

    const apiPayload = {
      quantity: parsedInput.quantity,
      secretKey: parsedInput.secretKey, // Used camelCase per the recent backend change
    };
    
    // Calling the newly created API
    await fetchClient(`/products/${parsedInput.productId}/devices`, {
      method: "POST",
      body: JSON.stringify(apiPayload),
    });

    revalidateTag("products", "default");
    revalidateTag(`product-${parsedInput.productId}`, "default");

    return {
      success: true,
      message: `${parsedInput.quantity} devices have been added to the inventory.`,
    };
  });
