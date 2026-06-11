"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import {
  TransactionFilters,
  TransactionsTable,
  TransactionDetailDrawer,
  useFinanceTransactionsAnimations,
} from "@/components/dashboard/finances";
import { CustomPagination } from "@/components/shared/custom-pagination";
import { toast } from "sonner";
import type {
  Transaction,
  TransactionStatus,
  PaymentMethod,
} from "@/types/finance-types";
import { useAction } from "next-safe-action/hooks";
import { getTransactionsAction } from "@/server/actions/transaction-actions";

// ============================================================================
// MOCK USER
// ============================================================================
import { mockUser } from "@/components/shared/dashboard/mock-user";

// ============================================================================
// PAGE CONTENT
// ============================================================================
export default function TransactionsPageContent() {
  const containerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  // State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<TransactionStatus | "all">("all");
  const [method, setMethod] = useState<PaymentMethod | "all">("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Detail drawer
  const [detailTransaction, setDetailTransaction] = useState<Transaction | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Initialize animations
  const { animateRowsEntrance } = useFinanceTransactionsAnimations(containerRef);

  // Fetch data
  const { execute: fetchTransactions } = useAction(getTransactionsAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        setTransactions(res.data.data as Transaction[]);
      }
      setIsLoading(false);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to load transactions");
      setIsLoading(false);
    },
  });

  useEffect(() => {
    fetchTransactions(undefined);
  }, [fetchTransactions]);

  useEffect(() => {
    if (!isLoading && transactions.length > 0) {
      requestAnimationFrame(() => {
        animateRowsEntrance(tableRef.current);
      });
    }
  }, [isLoading, transactions.length, animateRowsEntrance]);

  // ============================================================================
  // FILTERING
  // ============================================================================
  const filteredTransactions = useMemo(() => {
    return transactions.filter((txn) => {
      const matchesSearch =
        !searchQuery ||
        txn.transactionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        txn.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        txn.customer.name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = status === "all" || txn.status === status;
      const matchesMethod = method === "all" || txn.method === method;

      return matchesSearch && matchesStatus && matchesMethod;
    });
  }, [transactions, searchQuery, status, method]);

  // Apply sort (newest/oldest)
  const sortedTransactions = useMemo(() => {
    const copy = [...filteredTransactions];
    copy.sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });
    return copy;
  }, [filteredTransactions, sortOrder]);

  // ============================================================================
  // PAGINATION
  // ============================================================================
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedTransactions.slice(start, start + itemsPerPage);
  }, [sortedTransactions, currentPage]);

  // ============================================================================
  // HANDLERS
  // ============================================================================
  const handleRowClick = useCallback((txn: Transaction) => {
    setDetailTransaction(txn);
    setIsDetailOpen(true);
  }, []);

  const handleExport = useCallback(() => {
    toast.success("Transactions exported as CSV");
  }, []);

  const handleStatusChange = useCallback((value: TransactionStatus | "all") => {
    setStatus(value);
    setCurrentPage(1);
    // Re-animate rows after filter change
    requestAnimationFrame(() => {
      animateRowsEntrance(tableRef.current);
    });
  }, [animateRowsEntrance]);

  const handleMethodChange = useCallback((value: PaymentMethod | "all") => {
    setMethod(value);
    setCurrentPage(1);
    requestAnimationFrame(() => {
      animateRowsEntrance(tableRef.current);
    });
  }, [animateRowsEntrance]);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    requestAnimationFrame(() => {
      animateRowsEntrance(tableRef.current);
    });
  }, [animateRowsEntrance]);

  return (
    <DashboardShell user={mockUser}>
      <div ref={containerRef} className="space-y-4">
        {/* Filters */}
        <TransactionFilters
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          status={status}
          onStatusChange={handleStatusChange}
          method={method}
          onMethodChange={handleMethodChange}
          onExport={handleExport}
          sortOrder={sortOrder}
          onSortChange={(v) => { setSortOrder(v); setCurrentPage(1); requestAnimationFrame(() => animateRowsEntrance(tableRef.current)); }}
        />

        {/* Results Info */}
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-ink-light/50">
            {filteredTransactions.length} transaction{filteredTransactions.length !== 1 ? "s" : ""} found
          </p>
        </div>

        {/* Table */}
        <div ref={tableRef}>
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-orchid-main border-t-transparent"></div>
            </div>
          ) : (
            <TransactionsTable
              transactions={paginatedTransactions}
              onRowClick={handleRowClick}
              className="min-h-[500px]"
            />
          )}
        </div>

        {/* Pagination */}
        <CustomPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          className="mt-4"
        />
      </div>

      {/* Detail Drawer */}
      <TransactionDetailDrawer
        transaction={detailTransaction}
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        onRefundSuccess={() => {
          setIsDetailOpen(false);
          toast.success("Refund processed successfully");
        }}
      />
    </DashboardShell>
  );
}
