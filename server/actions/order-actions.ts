"use server";

import { z } from "zod";
import { actionClient } from "@/lib/safe-action";
import { fetchClient } from "@/lib/api-client";
import { revalidateTag } from "next/cache";
import { Order } from "@/types/order-types";

const toApiOrderStatus = (status: string) => {
  switch (status) {
    case "pending":
      return "PENDING";
    case "processing":
      return "PAID";
    case "shipped":
      return "SHIPPING";
    case "delivered":
      return "COMPLETED";
    case "cancelled":
      return "CANCELLED";
    default:
      return status.toUpperCase();
  }
};

// ============ Actions ============

/**
 * Get all orders (with high limit for MVP client sorting)
 */
export const getOrdersAction = actionClient
  .action(async () => {
    // Adding limit=1000 to fetch all orders for client side processing
    // Adjust based on how the backend actually paginates vs gets all
    const response = await fetchClient<{ data: Order[], meta: any }>("/orders", {
        method: "GET",
        next: { tags: ["orders"] },
    });

    // Handle case where backend returns array directly vs nested data
    const orders = Array.isArray(response) ? response : response.data || [];

    return {
      success: true,
      data: orders as Order[],
    };
  });

/**
 * Update an order's status
 */
const updateOrderStatusSchema = z.object({
  id: z.string(),
  status: z.string(),
});

export const updateOrderStatusAction = actionClient
  .schema(updateOrderStatusSchema)
  .action(async ({ parsedInput: { id, status } }) => {
    const apiStatus = toApiOrderStatus(status);
    
    await fetchClient(`/orders/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status: apiStatus }),
    });

    revalidateTag("orders", "default");
    revalidateTag(`order-${id}`, "default");

    return {
      success: true,
      message: `Order status updated to ${status}.`,
    };
  });

/**
 * Bulk update order statuses
 */
const bulkUpdateOrderStatusSchema = z.object({
  orderIds: z.array(z.string()),
  status: z.string(),
});

export const bulkUpdateOrderStatusAction = actionClient
  .schema(bulkUpdateOrderStatusSchema)
  .action(async ({ parsedInput: { orderIds, status } }) => {
    const apiStatus = toApiOrderStatus(status);
    
    await fetchClient(`/orders/bulk/status`, {
      method: "PUT",
      body: JSON.stringify({ orderIds, status: apiStatus }),
    });

    revalidateTag("orders", "default");

    return {
      success: true,
      message: `Updated ${orderIds.length} orders to ${status}.`,
    };
  });
