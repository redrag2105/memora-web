"use client";

import { useState, useEffect, useCallback } from "react";
import { TransactionDetailDrawer } from "./transaction-detail-drawer";
import { MOCK_TRANSACTIONS } from "@/app/(dashboard)/manager/finances/mock-data";
import type { Transaction } from "@/types/finance-types";

export default function GlobalTransactionDrawer() {
  const [open, setOpen] = useState(false);
  const [transaction, setTransaction] = useState<Transaction | null>(null);

  const handleOpenForOrder = useCallback((ev: Event) => {
    try {
      const detail = (ev as CustomEvent).detail as { orderId?: string; orderNumber?: string };
      if (!detail) return;
      const { orderId, orderNumber } = detail;

      // Try to find by orderId first, then by orderNumber (includes match)
      let found = null as Transaction | null;
      if (orderId) {
        found = MOCK_TRANSACTIONS.find((t) => t.orderId === orderId) ?? null;
      }
      if (!found && orderNumber) {
        found = MOCK_TRANSACTIONS.find(
          (t) => t.orderNumber === orderNumber || t.orderNumber.replace("#", "") === orderNumber.replace("#", "")
        ) ?? null;
      }

      if (found) {
        setTransaction(found);
        setOpen(true);
      } else {
        // If not found in mock data, still open drawer with a placeholder that shows orderNumber
        setTransaction({
          id: `unknown-${orderNumber ?? orderId}`,
          transactionId: `unknown-${orderNumber ?? orderId}`,
          orderId: orderId ?? "",
          orderNumber: orderNumber ?? "",
          customer: { id: "", name: "", email: "", avatar: undefined },
          method: "PAYOS",
          amount: 0,
          status: "PENDING",
          timeline: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        setOpen(true);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  useEffect(() => {
    window.addEventListener("open-transaction-for-order", handleOpenForOrder as EventListener);
    return () => window.removeEventListener("open-transaction-for-order", handleOpenForOrder as EventListener);
  }, [handleOpenForOrder]);

  return (
    <TransactionDetailDrawer
      transaction={transaction}
      open={open}
      onOpenChange={(v) => setOpen(v)}
    />
  );
}
