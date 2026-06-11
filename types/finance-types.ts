// ============================================================================
// FINANCE TYPES - Manager Dashboard
// ============================================================================

export type TransactionStatus = "PENDING" | "SUCCESS" | "FAILED";
export type PaymentMethod = "COD" | "PAYOS";
export type SortOrder = "asc" | "desc";
export type TransactionSortField = "date" | "amount" | "customer" | "transactionId";

// ============================================================================
// TRANSACTION
// ============================================================================
export interface TransactionCustomer {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface TransactionTimeline {
  event: string;
  timestamp: string;
  note?: string;
}

export interface Transaction {
  id: string;
  transactionId: string;
  orderId: string;
  orderNumber: string;
  customer: TransactionCustomer;
  method: PaymentMethod;
  amount: number;
  status: TransactionStatus;
  timeline: TransactionTimeline[];
  createdAt: string;
  updatedAt: string;
  note?: string;
}

// ============================================================================
// OVERVIEW METRICS
// ============================================================================
export interface FinanceMetrics {
  grossRevenue: number;
  netRevenue: number;
  pendingCod: number;
  refunded: number;
  grossChange: number;
  netChange: number;
  pendingChange: number;
  refundedChange: number;
}

// ============================================================================
// CASH FLOW DATA
// ============================================================================
export interface CashFlowDataPoint {
  day: number;
  moneyIn: number;
  moneyOut: number;
  net: number;
}

// ============================================================================
// REVENUE BY METHOD
// ============================================================================
export interface RevenueByMethod {
  method: string;
  value: number;
  percentage: number;
  color: string;
}

// ============================================================================
// STATUS DISPLAY CONFIG
// ============================================================================
export const transactionStatusConfig: Record<
  TransactionStatus,
  { label: string; color: string; bgColor: string; dotColor: string; icon: string }
> = {
  PENDING: {
    label: "Pending",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
    dotColor: "bg-amber-500",
    icon: "🟡",
  },
  SUCCESS: {
    label: "Success",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    dotColor: "bg-emerald-500",
    icon: "🟢",
  },
  FAILED: {
    label: "Failed",
    color: "text-red-700",
    bgColor: "bg-red-50",
    dotColor: "bg-red-500",
    icon: "🔴",
  },
};

// ============================================================================
// PAYMENT METHOD CONFIG
// ============================================================================
export const paymentMethodConfig: Record<
  PaymentMethod,
  { label: string; color: string; bgColor: string; icon: string }
> = {
  PAYOS: {
    label: "PayOS",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    icon: "🟢",
  },
  COD: {
    label: "COD",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
    icon: "🟡",
  },
};

// ============================================================================
// SORT FIELD LABELS
// ============================================================================
export const transactionSortFieldLabels: Record<TransactionSortField, string> = {
  date: "Date",
  amount: "Amount",
  customer: "Customer",
  transactionId: "Transaction ID",
};
