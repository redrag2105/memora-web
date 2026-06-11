import type { TransactionStatus, PaymentMethod } from "@/types/finance-types";

// ============================================================================
// FILTER OPTIONS
// ============================================================================
export const TRANSACTION_STATUS_OPTIONS: { value: TransactionStatus | "all"; label: string }[] = [
  { value: "all", label: "All Statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "SUCCESS", label: "Success" },
  { value: "FAILED", label: "Failed" },
];

export const FINANCE_METHOD_OPTIONS: { value: PaymentMethod | "all"; label: string }[] = [
  { value: "all", label: "All Methods" },
  { value: "PAYOS", label: "PayOS" },
  { value: "COD", label: "COD" },
];
