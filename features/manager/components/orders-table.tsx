"use client";

import { memo, forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { OrderRow as SharedOrderRow } from "@/components/dashboard/orders/order-row-list";
import type { Order as SharedOrder, OrderStatus } from "@/types/order-types";

// ============================================================================
// TYPES
// ============================================================================
export interface Order {
  id: string;
  customer: string;
  email: string;
  amount: string;
  totalAmount?: number;
  status: "Pending" | "Paid" | "Shipping" | "Completed" | "Cancelled";
  date: string;
  updatedAt: string;
  itemCount?: number;
}

export type OrderData = Order;

export interface OrdersTableProps {
  orders: Order[];
  isLoading?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, selected: boolean) => void;
  onSelectAll?: (selected: boolean) => void;
  onViewDetail?: (order: Order) => void;
  onViewAll?: () => void;
  onStatusChange?: (id: string, status: OrderStatus) => void;
  limit?: number;
  className?: string;
}

// Use shared OrderRow (list view) from components/dashboard
// We'll adapt the manager Order shape to the shared Order type at render time.

// ============================================================================
// MAIN ORDERS TABLE
// ============================================================================
export const OrdersTable = memo(
  forwardRef<HTMLDivElement, OrdersTableProps>(function OrdersTable(
    { 
      orders, 
      isLoading = false, 
      selectedIds,
      onSelectionChange,
      onSelectAll,
      onViewDetail,
      onViewAll,
      onStatusChange,
      limit,
      className 
    },
    ref
  ) {
    const selIds = selectedIds ?? new Set<string>();
    const onSelChange = onSelectionChange ?? (() => {});
    const onSelectAllFn = onSelectAll ?? (() => {});
    const onStatChange = onStatusChange ?? (() => {});

    // Apply limit if provided
    const displayedOrders = limit ? orders.slice(0, limit) : orders;

    const allSelected = orders.length > 0 && selIds.size === orders.length;
    const someSelected = selIds.size > 0 && selIds.size < orders.length;

    const handleSelectAll = useCallback(() => {
      if (allSelected || someSelected) {
        onSelectAllFn(false);
      } else {
        onSelectAllFn(true);
      }
    }, [allSelected, someSelected, onSelectAllFn]);

    if (isLoading) {
      return (
        <div ref={ref} className={cn("space-y-2", className)}>
          {Array.from({ length: limit || 6 }).map((_, i) => (
            <div key={i} className="h-[72px] w-full bg-slate-100/50 animate-pulse rounded-xl border border-slate-100" />
          ))}
        </div>
      );
    }

    if (orders.length === 0) {
      return (
        <div ref={ref} className={cn("empty-state flex flex-col items-center justify-center py-16", className)}>
          <div className="rounded-2xl bg-white/50 backdrop-blur-sm p-6 mb-4">
            <svg className="h-12 w-12 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M7 8h10M7 12h10M7 16h10" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-ink mb-1">No orders found</h3>
          <p className="text-sm text-slate-500 max-w-sm text-center">
            You don't have any orders yet. Once you do, they will appear here.
          </p>
        </div>
      );
    }

    return (
      <div ref={ref} className={cn("space-y-1", className)}>
        {/* View All Header Action */}
        {onViewAll && (
          <div className="flex justify-end px-2 mb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onViewAll}
              className="text-orchid-main hover:text-orchid-deep hover:bg-orchid-main/5 rounded-xl gap-1.5 text-xs font-semibold"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {/* Table Header */}
        <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-50/50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          <Checkbox
            checked={allSelected ? true : someSelected ? "indeterminate" : false}
            onCheckedChange={handleSelectAll}
            className="h-[18px] w-[18px] border-2 data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main data-[state=indeterminate]:bg-orchid-main data-[state=indeterminate]:border-orchid-main"
          />
          <div className="w-32 shrink-0">Order ID</div>
          <div className="flex-1">Customer</div>
          <div className="w-28 shrink-0">Status</div>
          <div className="w-24 shrink-0">Payment</div>
          <div className="w-14 shrink-0 text-center">Items</div>
          <div className="w-24 shrink-0 text-right">Total</div>
          <div className="w-7 shrink-0" />
        </div>

        {/* List of Orders */}
        <div className="flex flex-col gap-2">
          {displayedOrders.map((order) => {
            const parsedAmount = order.totalAmount ?? (Number(order.amount.replace(/[^0-9.-]+/g, "")) || 0);
            const mapStatus = (s: Order["status"]) => {
              switch (s) {
                case "Paid":
                  return "PAID" as const;
                case "Shipping":
                  return "SHIPPING" as const;
                case "Completed":
                  return "COMPLETED" as const;
                case "Cancelled":
                  return "CANCELLED" as const;
                default:
                  return "PENDING" as const;
              }
            };

            console.log('Rendering order with status:', order.status, 'mapped to:', mapStatus(order.status));

            const sharedOrder: SharedOrder = {
              id: order.id,
              orderNumber: order.id,
              customer: { id: order.id, name: order.customer, email: order.email },
              items: Array.from({ length: order.itemCount || 0 }) as any,
              subtotal: parsedAmount,
              tax: 0,
              shipping: 0,
              discount: 0,
              total: parsedAmount,
              status: mapStatus(order.status) as any,
              paymentMethod: "paypal" as any,
              paymentStatus: "paid" as any,
              shippingAddress: { line1: "", city: "", state: "", zip: "", country: "" },
              createdAt: order.date,
              updatedAt: order.updatedAt,
            } as SharedOrder;

            return (
              <SharedOrderRow
                key={order.id}
                order={sharedOrder}
                isSelected={selIds.has(order.id)}
                onSelect={onSelChange}
                onViewDetail={() => onViewDetail?.(order)}
                onStatusChange={onStatChange}
              />
            );
          })}
        </div>
        
      </div>
    );
  })
);

OrdersTable.displayName = "OrdersTable";
