"use client";

import { useState, useEffect, useCallback } from "react";
import { OrderDetailModal } from "./order-detail-modal";
import { MOCK_ORDERS } from "@/app/(dashboard)/manager/orders/mock-data";
import type { Order } from "@/types/order-types";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function GlobalOrderModal() {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);

  const handleOpen = useCallback((ev: Event) => {
    const detail = (ev as CustomEvent).detail as { orderNumber?: string; orderId?: string };
    if (!detail) return;
    const { orderNumber, orderId } = detail;

    let found: Order | undefined;
    if (orderId) found = MOCK_ORDERS.find((o) => o.id === orderId);
    if (!found && orderNumber) {
      found = MOCK_ORDERS.find((o) => o.orderNumber === orderNumber || o.orderNumber.includes(orderNumber));
    }

    if (found) {
      setOrder(found);
      setOpen(true);
    } else {
      // If not found, show a simple fallback dialog indicating missing mock data
      setOrder({
        id: "unknown",
        orderNumber: orderNumber ?? "Unknown",
        customer: { id: "", name: "Unknown", email: "" },
        items: [],
        subtotal: 0,
        tax: 0,
        shipping: 0,
        discount: 0,
        total: 0,
        status: "PENDING",
        paymentMethod: "PAYOS",
        paymentStatus: "pending",
        shippingAddress: { line1: "", city: "", state: "", zip: "", country: "" },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        statusHistory: [],
      });
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("open-order-modal", handleOpen as EventListener);
    return () => window.removeEventListener("open-order-modal", handleOpen as EventListener);
  }, [handleOpen]);

  if (!order) return null;

  // If we have a full order object from mock data, prefer rendering OrderDetailModal (it expects isOpen/order/onClose)
  // If the order is the fallback (id === 'unknown'), render a simple dialog.
  if (order.id === "unknown") {
    return (
      <Dialog open={open} onOpenChange={(v) => { if (!v) setOpen(false); }}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Order {order.orderNumber}</DialogTitle>
          <DialogDescription>Order details are not available in mock data.</DialogDescription>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <OrderDetailModal
      isOpen={open}
      order={order}
      onClose={() => setOpen(false)}
    />
  );
}
