// ============================================================================
// ORDER TYPES - Manager Dashboard
// ============================================================================

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "SHIPPING"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentMethod = "PAYOS" | "COD";
export type PaymentStatus = "paid" | "pending" | "failed" | "refunded";

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
  imageUrl?: string;
}

export interface OrderCustomer {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface OrderAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customer: OrderCustomer;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddress: OrderAddress;
  trackingNumber?: string;
  notes?: string;
  statusHistory?: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// FILTER & SORT TYPES
// ============================================================================
export type OrderSortField = "createdAt" | "total" | "orderNumber" | "customer";
export type SortOrder = "asc" | "desc";

export interface OrderFilter {
  search: string;
  status: OrderStatus | "all";
  paymentMethod: PaymentMethod | "all";
  paymentStatus: PaymentStatus | "all";
  dateRange: { from?: Date; to?: Date } | null;
}

export const orderSortFieldLabels: Record<OrderSortField, string> = {
  createdAt: "Date",
  total: "Amount",
  orderNumber: "Order #",
  customer: "Customer",
};

// ============================================================================
// STATUS DISPLAY CONFIG
// ============================================================================
export const orderStatusConfig: Record<
  OrderStatus,
  { label: string; color: string; bgColor: string; dotColor: string }
> = {
  PENDING: {
    label: "Pending",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
    dotColor: "bg-amber-500",
  },
  PAID: {
    label: "Paid",
    color: "text-blue-700",
    bgColor: "bg-blue-50",
    dotColor: "bg-blue-500",
  },
  SHIPPING: {
    label: "Shipping",
    color: "text-orchid-main",
    bgColor: "bg-orchid-main/10",
    dotColor: "bg-orchid-main",
  },
  COMPLETED: {
    label: "Completed",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    dotColor: "bg-emerald-500",
  },
  CANCELLED: {
    label: "Cancelled",
    color: "text-red-700",
    bgColor: "bg-red-50",
    dotColor: "bg-red-500",
  },
};

// ============================================================================
// PAYMENT METHOD CONFIG
// ============================================================================
export const paymentMethodConfig: Record<
  PaymentMethod,
  { label: string}
> = {
  PAYOS: { label: "PayOS" },
  COD: { label: "COD" },
};

export const paymentStatusConfig: Record<
  PaymentStatus,
  { label: string; color: string; bgColor: string }
> = {
  paid: { label: "Paid", color: "text-emerald-700", bgColor: "bg-emerald-50" },
  pending: {
    label: "Pending",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
  },
  failed: { label: "Failed", color: "text-red-700", bgColor: "bg-red-50" },
  refunded: {
    label: "Refunded",
    color: "text-slate-600",
    bgColor: "bg-slate-100",
  },
};

// ============================================================================
// ORDER STATS
// ============================================================================
export interface OrderStats {
  totalOrders: { value: number; change: number };
  revenue: { value: string; change: number };
  pending: { value: number; change: number };
  delivered: { value: number; change: number };
}
