import { fetchClient } from "@/lib/api-client";
import { Order } from "@/types/order-types";
import { cookies } from "next/headers";

/**
 * Get current user's orders
 */
export async function getOrders(): Promise<Order[]> {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get("accessToken")?.value ||
      cookieStore.get("access_token")?.value;

    if (!token) return [];

    // Decode token to get user ID
    let userId = "";
    try {
      const payloadBase64 = token.split(".")[1];
      const decodedPayload = JSON.parse(
        Buffer.from(payloadBase64, "base64").toString(),
      );
      userId = decodedPayload.sub;
    } catch (e) {
      console.error("Failed to decode token in getOrders:", e);
      return [];
    }

    if (!userId) return [];

    const response = await fetchClient<any>(`/orders/user/${userId}`, {
      next: { tags: ["orders"] },
    });
    // const response = await fetchClient<any>(`/orders/user`, {
    //   next: { tags: ["orders"] },
    // });

    if (response && response.data && Array.isArray(response.data)) {
      return response.data;
    } else if (Array.isArray(response)) {
      return response;
    }
    return [];
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return [];
  }
}

/**
 * Get a single order by ID
 */
export async function getOrderById(id: string): Promise<Order | null> {
  try {
    const response = await fetchClient<any>(`/orders/${id}`, {
      next: { tags: [`order-${id}`] },
    });

    if (response && response.data) {
      return response.data;
    }
    return response || null;
  } catch (error) {
    console.error(`Failed to fetch order ${id}:`, error);
    return null;
  }
}

/**
 * Get all orders (Admin/Manager)
 */
export async function getAllOrders(page = 1, limit = 50): Promise<{data: Order[], total: number}> {
  try {
    const response = await fetchClient<any>('/orders?page=&limit=', {
      next: { tags: ['orders-all'] }
    });
    if (response && response.data) {
      return { data: response.data, total: response.total || 0 };
    }
    return { data: Array.isArray(response) ? response : [], total: 0 };
  } catch (error) {
    console.error('Failed to fetch all orders:', error);
    return { data: [], total: 0 };
  }
}

/**
 * Update order status
 */
export async function updateOrderStatus(id: string, status: string): Promise<boolean> {
  try {
    await fetchClient<any>('/orders/', {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    return true;
  } catch (error) {
    console.error('Failed to update order status:', error);
    return false;
  }
}

/**
 * Bulk update order status
 */
export async function bulkUpdateOrderStatus(orderIds: string[], status: string): Promise<boolean> {
  try {
    await fetchClient<any>('/orders/bulk/status', {
      method: 'PUT',
      body: JSON.stringify({ orderIds, status })
    });
    return true;
  } catch (error) {
    console.error('Failed to bulk update order status:', error);
    return false;
  }
}
