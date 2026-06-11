"use client";

import { memo, forwardRef, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Order, OrderStatus } from "@/types/order-types";
import { orderStatusConfig, paymentMethodConfig } from "@/types/order-types";

import { MoreHorizontalIcon, EyeIcon, PackageIcon, TruckIcon, CalendarIcon } from "@/components/shared/icons";
import { RowCard } from "@/components/shared/RowCard";

// HELPERS
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

const formatDate = (dateStr: string) =>
  new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(dateStr)
  );

// ORDER ROW LIST VIEW - Compact horizontal layout
interface OrderRowProps {
  order: Order;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  className?: string;
}

export const OrderRow = memo(
  forwardRef<HTMLDivElement, OrderRowProps>(function OrderRow(
    { order, isSelected, onSelect, onViewDetail, onStatusChange, className },
    ref
  ) {
    const rowRef = useRef<HTMLDivElement>(null);
    const rowElement = (ref as React.RefObject<HTMLDivElement>) || rowRef;

    const statusConfig = orderStatusConfig[order.status] ?? orderStatusConfig.PENDING;
    const payConfig = paymentMethodConfig[order.paymentMethod] ?? paymentMethodConfig.PAYOS;

    const handleCheckboxClick = useCallback(() => {
      onSelect(order.id, !isSelected);
    }, [order.id, isSelected, onSelect]);

    const handleRowClick = useCallback((e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return;
      onViewDetail(order);
    }, [order, onViewDetail]);

    return (
      <RowCard
        ref={rowElement}
        dataFlipId={`order-${order.id}`}
        className={cn("order-row order-card", className)}
        isSelected={isSelected}
        onClick={handleRowClick}
      >
        {/* Checkbox */}
        <Checkbox
          checked={isSelected}
          onCheckedChange={handleCheckboxClick}
          className={cn(
            "h-4 w-4 border-2",
            "data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main"
          )}
        />

        {/* Order Number + Date */}
        <div className="w-32 shrink-0">
          <span className="text-sm font-semibold text-ink font-mono tracking-tight">
            {order.orderNumber}
          </span>
          <p className="text-xs text-slate-400 mt-0.5">{formatDate(order.createdAt)}</p>
        </div>

        {/* Customer */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-orchid-main/8 text-orchid-main text-[10px] font-semibold shrink-0">
            {order.customer.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink truncate">{order.customer.name}</p>
            <p className="text-xs text-slate-400 truncate">{order.customer.email}</p>
          </div>
        </div>

        {/* Status */}
        <div className="w-28 shrink-0">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium",
              statusConfig.bgColor,
              statusConfig.color
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
            {statusConfig.label}
          </span>
        </div>

        {/* Payment */}
        <div className="w-24 shrink-0">
          <span className="text-xs font-medium text-slate-600">{payConfig.label}</span>
        </div>

        {/* Items */}
        <div className="w-14 shrink-0 text-center">
          <span className="text-sm tabular-nums text-ink">{order.items.length}</span>
        </div>

        {/* Total */}
        <div className="w-24 shrink-0 text-right">
          <span className="text-sm font-semibold tabular-nums text-ink">
            {formatCurrency(order.total)}
          </span>
        </div>

        {/* Actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg shrink-0",
                "text-slate-400 hover:text-slate-600 hover:bg-slate-100",
                "opacity-0 group-hover:opacity-100 transition-all duration-200"
              )}
            >
              <MoreHorizontalIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 rounded-xl">
            <DropdownMenuItem onClick={() => onViewDetail(order)} className="gap-2 text-sm">
              <EyeIcon /> View Details
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </RowCard>
    );
  })
);

// ORDER ROW SKELETON
export const OrderRowSkeleton = memo(function OrderRowSkeleton() {
  return (
    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white/40 border-[0.5px] border-slate-200/30 animate-pulse">
      <div className="h-4 w-4 rounded-sm bg-slate-200/50" />
      <div className="w-32 shrink-0">
        <div className="h-3.5 w-24 rounded-md bg-slate-200/50" />
        <div className="h-3 w-16 rounded-md bg-slate-200/30 mt-1" />
      </div>
      <div className="flex items-center gap-2 flex-1">
        <div className="h-7 w-7 rounded-full bg-slate-200/50" />
        <div>
          <div className="h-3 w-24 rounded-md bg-slate-200/50" />
          <div className="h-2.5 w-32 rounded-md bg-slate-200/30 mt-1" />
        </div>
      </div>
      <div className="w-28 shrink-0"><div className="h-6 w-20 rounded-lg bg-slate-200/40" /></div>
      <div className="w-24 shrink-0"><div className="h-3 w-16 rounded-md bg-slate-200/40" /></div>
      <div className="w-14 shrink-0 text-center"><div className="h-3 w-4 mx-auto rounded-md bg-slate-200/40" /></div>
      <div className="w-24 shrink-0 text-right"><div className="h-3.5 w-16 ml-auto rounded-md bg-slate-200/50" /></div>
      <div className="h-7 w-7 rounded-lg bg-slate-200/30" />
    </div>
  );
});
