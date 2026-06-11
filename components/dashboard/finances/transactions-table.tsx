"use client";

import { memo, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import { toast } from "sonner";
import type { Transaction, TransactionStatus, PaymentMethod } from "@/types/finance-types";
import { transactionStatusConfig, paymentMethodConfig } from "@/types/finance-types";

import { Copy } from "lucide-react";

// ============================================================================
// FORMAT HELPERS
// ============================================================================
const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    Math.abs(value)
  );

const formatDate = (dateStr: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateStr));

// ============================================================================
// STATUS BADGE
// ============================================================================
// Using UnifiedBadge for status/method for consistent styling

// ============================================================================
// TRANSACTIONS TABLE
// ============================================================================
export interface TransactionsTableProps {
  transactions: Transaction[];
  onRowClick: (transaction: Transaction) => void;
  className?: string;
}

export const TransactionsTable = memo(function TransactionsTable({
  transactions,
  onRowClick,
  className,
}: TransactionsTableProps) {
  const handleCopyId = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    toast.success("Transaction ID copied!");
  }, []);

  return (
    <div className={cn("space-y-1", className)}>
      {/* Table Header */}
      <div className="flex items-center gap-4 rounded-xl bg-slate-50/50 px-4 py-2 text-xs font-medium uppercase tracking-wider text-slate-500">
        <div className="w-[160px] shrink-0">Date</div>
        <div className="w-[180px] shrink-0">Transaction ID</div>
        <div className="w-[100px] shrink-0">Order</div>
        <div className="min-w-[160px] flex-1">Customer</div>
        <div className="w-[130px] shrink-0">Method</div>
        <div className="w-[120px] shrink-0 text-right">Amount</div>
        <div className="w-[120px] shrink-0">Status</div>
      </div>

      {/* Table Body */}
      {transactions.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-sm text-ink-light/50">
          No transactions found
        </div>
      ) : (
        transactions.map((txn) => (
          <div
            key={txn.id}
            onClick={() => onRowClick(txn)}
            className={cn(
              "finance-table-row group relative flex items-center gap-4 rounded-xl px-4 py-3 cursor-pointer",
              "bg-white/60 backdrop-blur-sm border-[0.5px] border-slate-200/40",
              "transition-[background-color,box-shadow] duration-150 ease-out",
              "hover:bg-white/95 hover:shadow-[0_2px_8px_-2px_rgba(20,40,29,0.1)]"
            )}
          >
              {/* Date */}
              <div className="w-[160px] shrink-0 text-sm text-ink-light/70">
                {formatDate(txn.createdAt)}
              </div>

              {/* Transaction ID */}
              <div className="w-[180px] shrink-0 flex items-center gap-1.5">
                <span className="text-sm font-mono font-medium text-ink truncate">
                  {txn.transactionId}
                </span>
                <button
                  onClick={(e) => handleCopyId(e, txn.transactionId)}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-ink-light/30 hover:text-ink-light/60 hover:bg-ink/5 transition-colors"
                  title="Copy ID"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>

              {/* Order */}
              <div className="w-[100px] shrink-0 text-sm font-semibold text-orchid-main">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.dispatchEvent(
                      new CustomEvent("open-order-modal", {
                        detail: { orderNumber: txn.orderNumber, orderId: txn.orderId },
                      })
                    );
                  }}
                  className="hover:underline"
                  title={`Open order ${txn.orderNumber}`}
                >
                  {txn.orderNumber}
                </button>
              </div>

              {/* Customer */}
              <div className="min-w-[160px] flex-1 flex items-center gap-2.5">
                <Avatar className="h-7 w-7">
                  {txn.customer.avatar && (
                    <AvatarImage src={txn.customer.avatar} alt={txn.customer.name} />
                  )}
                  <AvatarFallback className="bg-orchid-main/6 text-[9px] font-semibold text-orchid-main/80">
                    {txn.customer.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-ink truncate">
                  {txn.customer.name}
                </span>
              </div>

              {/* Method */}
              <div className="w-[130px] shrink-0">
                <UnifiedBadge kind="method">
                  <span className="inline-flex items-center gap-1">
                    <span className="text-[10px]">{paymentMethodConfig[txn.method].icon}</span>
                    <span>{paymentMethodConfig[txn.method].label}</span>
                  </span>
                </UnifiedBadge>
              </div>

              {/* Amount */}
              <div className="w-[120px] shrink-0 text-right">
                <span
                  className={cn(
                    "text-sm font-bold tabular-nums",
                    txn.status === "FAILED" || txn.amount < 0
                      ? "text-red-600"
                      : "text-ink"
                  )}
                >
                  {txn.amount < 0 ? "-" : ""}
                  {formatVND(txn.amount)}
                </span>
              </div>

              {/* Status */}
              <div className="w-[120px] shrink-0">
                <UnifiedBadge kind="status">
                  <span className="inline-flex items-center gap-2">
                    <span className={cn("h-1.5 w-1.5 rounded-full", transactionStatusConfig[txn.status].dotColor)} />
                    <span>{transactionStatusConfig[txn.status].label}</span>
                  </span>
                </UnifiedBadge>
              </div>
            </div>
          ))
        )}
    </div>
  );
});


