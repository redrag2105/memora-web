"use client";

import { memo, forwardRef, useState, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal,
  Eye,
  Package,
  Truck,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { Order, OrderStatus } from "@/types/order-types";
import { orderStatusConfig, paymentMethodConfig } from "@/types/order-types";
import { useOrderRowExpand } from "./use-order-animations";

// ============================================================================
// HELPERS
// ============================================================================
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

const formatDate = (dateStr: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(dateStr)
  );

const formatTime = (dateStr: string) =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(
    new Date(dateStr)
  );

// ============================================================================
// STATUS BADGE (using UnifiedBadge)
// ============================================================================
const OrderStatusBadge = memo(function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config = orderStatusConfig[status] ?? orderStatusConfig.PENDING;
  return (
    <UnifiedBadge kind="status">
      <span className="inline-flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 rounded-full", config.dotColor)} />
        <span>{config.label}</span>
      </span>
    </UnifiedBadge>
  );
});

// ============================================================================
// EXPANDED ROW DETAIL
// ============================================================================
const OrderRowDetail = memo(function OrderRowDetail({ order }: { order: Order }) {
  return (
    <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Items */}
        <div className="detail-item space-y-3">
          <h4 className="text-xs font-medium uppercase tracking-wider text-ink-light/50">
            Items ({order.items.length})
          </h4>
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-ink">{item.productName}</span>
                  <span className="text-slate-400">×{item.quantity}</span>
                </div>
                <span className="font-medium text-ink tabular-nums">{formatCurrency(item.total)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping */}
        <div className="detail-item space-y-3">
          <h4 className="text-xs font-medium uppercase tracking-wider text-ink-light/50">
            Shipping Address
          </h4>
          <div className="text-sm text-slate-600 space-y-1">
            <p className="font-medium text-ink">{order.customer.name}</p>
            <p>{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
            <p>
              {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
              {order.shippingAddress.zip}
            </p>
            <p>{order.shippingAddress.country}</p>
          </div>
          {order.trackingNumber && (
            <div className="pt-2">
              <span className="text-xs text-slate-400">Tracking: </span>
              <span className="text-xs font-mono text-orchid-main">{order.trackingNumber}</span>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="detail-item space-y-3">
          <h4 className="text-xs font-medium uppercase tracking-wider text-ink-light/50">
            Order Summary
          </h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Subtotal</span>
              <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Shipping</span>
              <span className="tabular-nums">{formatCurrency(order.shipping)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tax</span>
              <span className="tabular-nums">{formatCurrency(order.tax)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span className="tabular-nums">-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-ink">
              <span>Total</span>
              <span className="tabular-nums">{formatCurrency(order.total)}</span>
            </div>
          </div>
          {order.notes && (
            <div className="pt-2">
              <span className="text-xs text-slate-400">Notes: </span>
              <span className="text-xs text-slate-600">{order.notes}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// ORDER TABLE ROW
// ============================================================================
interface OrderRowProps {
  order: Order;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
}

const OrderRow = memo(function OrderRow({
  order,
  isSelected,
  onSelect,
  onViewDetail,
  onStatusChange,
}: OrderRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const expandRef = useRef<HTMLDivElement>(null);
  const { expand, collapse } = useOrderRowExpand();
  const payConfig = paymentMethodConfig[order.paymentMethod] ?? paymentMethodConfig.PAYOS;

  const toggleExpand = useCallback(() => {
    if (!expandRef.current) return;
    if (isExpanded) {
      collapse(expandRef.current, () => setIsExpanded(false));
    } else {
      setIsExpanded(true);
      requestAnimationFrame(() => {
        if (expandRef.current) expand(expandRef.current);
      });
    }
  }, [isExpanded, expand, collapse]);

  return (
    <>
      <tr
        data-flip-id={`order-${order.id}`}
        className={cn(
          "order-row group transition-colors duration-150",
          isSelected ? "bg-orchid-main/[0.03]" : "hover:bg-ink/[0.015]"
        )}
      >
        {/* Checkbox */}
        <td className="w-12 px-4 py-3.5">
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelect(order.id, !!checked)}
            className="data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main"
          />
        </td>

        {/* Order # */}
        <td className="px-4 py-3.5">
          <button
            onClick={toggleExpand}
            className="flex items-center gap-2 group/expand"
          >
            <span className="text-sm font-semibold text-ink font-mono tracking-tight">
              {order.orderNumber}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400 transition-transform" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform" strokeWidth={1.5} />
            )}
          </button>
          <span className="text-xs text-slate-400 mt-0.5 block">
            {formatDate(order.createdAt)} · {formatTime(order.createdAt)}
          </span>
        </td>

        {/* Customer */}
        <td className="px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orchid-main/8 text-orchid-main text-xs font-semibold">
              {order.customer.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </div>
            <div>
              <p className="text-sm font-medium text-ink">{order.customer.name}</p>
              <p className="text-xs text-slate-400">{order.customer.email}</p>
            </div>
          </div>
        </td>

        {/* Status */}
        <td className="px-4 py-3.5">
          <OrderStatusBadge status={order.status} />
        </td>

        {/* Payment */}
        <td className="px-4 py-3.5">
          <span className="text-sm text-slate-600">{payConfig.label}</span>
        </td>

        {/* Items */}
        <td className="px-4 py-3.5">
          <span className="text-sm text-slate-600 tabular-nums">
            {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
          </span>
        </td>

        {/* Total */}
        <td className="px-4 py-3.5">
          <span className="text-sm font-semibold text-ink tabular-nums">
            {formatCurrency(order.total)}
          </span>
        </td>

        {/* Actions */}
        <td className="px-4 py-3.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors duration-150">
                <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl">
              <DropdownMenuItem onClick={() => onViewDetail(order)} className="gap-2 text-sm">
                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} /> View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onStatusChange(order.id, "COMPLETED")}
                className="gap-2 text-sm"
                disabled={order.status === "COMPLETED"}
              >
                <CheckCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Mark Completed
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onStatusChange(order.id, "CANCELLED")}
                className="gap-2 text-sm text-red-600"
                disabled={order.status === "CANCELLED"}
              >
                <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Cancel Order
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </td>
      </tr>
      {/* Expandable detail */}
      {isExpanded && (
        <tr>
          <td colSpan={8} className="p-0">
            <div ref={expandRef} style={{ overflow: "hidden" }}>
              <OrderRowDetail order={order} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
});

// ============================================================================
// ORDER TABLE
// ============================================================================
export interface OrderTableProps {
  orders: Order[];
  selectedIds: Set<string>;
  onSelectionChange: (id: string, selected: boolean) => void;
  onSelectAll: (selected: boolean) => void;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
}

export const OrderTable = memo(
  forwardRef<HTMLDivElement, OrderTableProps>(function OrderTable(
    { orders, selectedIds, onSelectionChange, onSelectAll, onViewDetail, onStatusChange },
    ref
  ) {
    const allSelected = orders.length > 0 && selectedIds.size === orders.length;
    const someSelected = selectedIds.size > 0 && !allSelected;

    return (
      <div ref={ref} className="overflow-hidden rounded-2xl border border-slate-200/50 bg-white/60 backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="w-12 px-4 py-3">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={() => {
                      if (allSelected || someSelected) {
                        onSelectAll(false);
                      } else {
                        onSelectAll(true);
                      }
                    }}
                    className="h-[18px] w-[18px] data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main data-[state=indeterminate]:bg-orchid-main data-[state=indeterminate]:border-orchid-main"
                  />
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Order
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Customer
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Payment
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Items
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-ink-light/50">
                  Total
                </th>
                <th className="w-16 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="rounded-2xl bg-white/60 backdrop-blur-sm p-5 border border-slate-200/50">
                        <ShoppingBagIcon className="h-12 w-12 text-slate-300" />
                      </div>
                      <h3 className="text-lg font-semibold text-ink">No orders found</h3>
                      <p className="text-sm text-slate-500 max-w-sm">
                        Try adjusting your filters to find what you&apos;re looking for.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    isSelected={selectedIds.has(order.id)}
                    onSelect={onSelectionChange}
                    onViewDetail={onViewDetail}
                    onStatusChange={onStatusChange}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  })
);

// Simple inline SVG for empty state
const ShoppingBagIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
);
