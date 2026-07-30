import { apiUrl } from "@/lib/api-base";

export type LookupOrder = {
  id: string;
  orderCode: string;
  status: string;
  captureRoute?: string;
  designSource?: string;
  totalPrice?: number;
  paidAmount?: number;
  remainingAmount?: number;
  customerName?: string;
  customerPhone?: string;
  createdAt?: string;
  updatedAt?: string;
};

type ApiEnvelope<T> = {
  data?: T;
  order?: LookupOrder;
};

function unwrapOrder(payload: unknown): LookupOrder | null {
  if (!payload || typeof payload !== "object") return null;

  const root = payload as ApiEnvelope<{ order?: LookupOrder } | LookupOrder>;

  if (root.data) {
    const data = root.data;
    if (typeof data === "object" && data !== null && "order" in data && data.order) {
      return data.order;
    }
    if (
      typeof data === "object" &&
      data !== null &&
      "orderCode" in data &&
      typeof (data as LookupOrder).orderCode === "string"
    ) {
      return data as LookupOrder;
    }
  }

  if (root.order) return root.order;

  if (
    "orderCode" in root &&
    typeof (root as unknown as LookupOrder).orderCode === "string"
  ) {
    return root as unknown as LookupOrder;
  }

  return null;
}

export type LookupOrderResult =
  | { status: "found"; order: LookupOrder }
  | { status: "not_found" }
  | { status: "not_walk_in"; order: LookupOrder }
  | { status: "error"; message: string };

function isWalkInOrder(order: LookupOrder): boolean {
  const route = (order.captureRoute || "").trim().toUpperCase();
  // Walk-in / atelier guest orders are OFFLINE in BE.
  // Empty route still allowed (legacy rows) if order exists via public lookup.
  return !route || route === "OFFLINE" || route === "WALK_IN" || route === "ATELIER";
}

/** POST /api/v1/orders/lookup — public guest order status by order_code. */
export async function lookupOrderByCode(
  orderCode: string,
): Promise<LookupOrderResult> {
  const code = orderCode.trim();
  if (!code) return { status: "not_found" };

  try {
    const res = await fetch(apiUrl("/orders/lookup"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderCode: code }),
      cache: "no-store",
    });

    if (res.status === 404) return { status: "not_found" };

    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        status: "error",
        message: "Unable to look up this order right now. Please try again.",
      };
    }

    const order = unwrapOrder(json);
    if (!order) return { status: "not_found" };

    if (!isWalkInOrder(order)) {
      return { status: "not_walk_in", order };
    }

    return { status: "found", order };
  } catch {
    return {
      status: "error",
      message: "Unable to reach the order service. Please try again.",
    };
  }
}
