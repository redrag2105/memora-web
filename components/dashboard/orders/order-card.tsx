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
import { OrderRow, OrderRowSkeleton } from "./order-row-list";

// ============================================================================
// ICONS - Matching product-card style
// ============================================================================
const MoreHorizontalIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const EyeIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const PackageIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const TruckIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="1" y="3" width="15" height="13" />
    <polygon points="16,8 20,8 23,11 23,16 16,16 16,8" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </svg>
);

const CalendarIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

// ============================================================================
// HELPERS
// ============================================================================
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

const formatDate = (dateStr: string) =>
  new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(dateStr)
  );

// ============================================================================
// ORDER CARD - Premium glassmorphism style matching ProductCard
// ============================================================================
interface OrderCardProps {
  order: Order;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const OrderCard = memo(
  forwardRef<HTMLDivElement, OrderCardProps>(function OrderCard(
    { order, isSelected, onSelect, onViewDetail, onStatusChange, className, style },
    ref
  ) {
    const statusConfig = orderStatusConfig[order.status] ?? orderStatusConfig.PENDING;
    const payConfig = paymentMethodConfig[order.paymentMethod] ?? paymentMethodConfig.PAYOS;

    // Selection handler - subtle ring, no scale animation
    const handleCheckboxClick = useCallback(() => {
      onSelect(order.id, !isSelected);
    }, [order.id, isSelected, onSelect]);

    // Click to view detail
    const handleCardClick = useCallback((e: React.MouseEvent) => {
      // Don't trigger if clicking checkbox or menu
      if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return;
      onViewDetail(order);
    }, [order, onViewDetail]);

    return (
      <div
        ref={ref}
        data-flip-id={`order-${order.id}`}
        onClick={handleCardClick}
        style={style}
        className={cn(
          "order-card group relative overflow-hidden rounded-2xl cursor-pointer flex flex-col",
          "bg-white border border-slate-200/60",
          "shadow-sm shadow-slate-900/5",
          "transition-shadow duration-200 ease-out",
          "hover:shadow-md hover:shadow-slate-900/8",
          isSelected && "ring-2 ring-orchid-main/50 border-orchid-main/40",
          className
        )}
      >
        {/* Selection checkbox - appears on hover */}
        <div className="absolute top-3 left-3 z-20">
          <Checkbox
            checked={isSelected}
            onCheckedChange={handleCheckboxClick}
            className={cn(
              "h-5 w-5 rounded-md border-2 transition-opacity duration-150",
              "data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main",
              "opacity-0 group-hover:opacity-100 data-[state=checked]:opacity-100"
            )}
          />
        </div>

        {/* Card Content */}
        <div className="p-5 pt-4 flex flex-col flex-1">
          {/* Top row: Order # + Date + Actions */}
          <div className="flex items-start justify-between mb-4 ml-7">
            <div>
              <span className="text-sm font-semibold text-ink font-mono tracking-tight">
                {order.orderNumber}
              </span>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400">
                <CalendarIcon />
                {formatDate(order.createdAt)}
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg",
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
          </div>

          {/* Customer */}
          <div className="flex items-center gap-2.5 mb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orchid-main/8 text-orchid-main text-xs font-semibold shrink-0">
              {order.customer.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{order.customer.name}</p>
              <p className="text-xs text-slate-400 truncate">{order.customer.email}</p>
            </div>
          </div>

          {/* Items summary */}
          <div className="text-xs text-slate-500 mb-4 space-y-0.5">
            {order.items.slice(0, 2).map((item) => (
              <span key={item.id} className="block truncate">
                {item.productName} ×{item.quantity}
              </span>
            ))}
            {order.items.length > 2 && (
              <span className="text-slate-400">+{order.items.length - 2} more</span>
            )}
          </div>

          {/* Spacer to push footer down */}
          <div className="flex-1" />

          {/* Bottom: Status + Total */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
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
            <div className="text-right">
              <span className="text-lg font-bold text-ink tabular-nums tracking-tight">
                {formatCurrency(order.total)}
              </span>
              <span className="text-[11px] text-slate-400 block">
                {payConfig.label}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  })
);

// ============================================================================
// ORDER CARD SKELETON - Matching ProductCardSkeleton style
// ============================================================================
export const OrderCardSkeleton = memo(function OrderCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white/60 border border-slate-200/30 animate-pulse">
      <div className="p-5">
        <div className="flex items-start justify-between mb-4 ml-7">
          <div>
            <div className="h-4 w-24 rounded-md bg-slate-200/60" />
            <div className="h-3 w-16 rounded-md bg-slate-200/40 mt-2" />
          </div>
          <div className="h-7 w-7 rounded-lg bg-slate-200/40" />
        </div>
        <div className="flex items-center gap-2.5 mb-4">
          <div className="h-8 w-8 rounded-full bg-slate-200/50" />
          <div>
            <div className="h-3.5 w-28 rounded-md bg-slate-200/50" />
            <div className="h-3 w-36 rounded-md bg-slate-200/30 mt-1.5" />
          </div>
        </div>
        <div className="space-y-1.5 mb-4">
          <div className="h-3 w-full rounded-md bg-slate-200/30" />
          <div className="h-3 w-3/4 rounded-md bg-slate-200/30" />
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <div className="h-6 w-20 rounded-lg bg-slate-200/40" />
          <div className="text-right">
            <div className="h-5 w-16 rounded-md bg-slate-200/50" />
            <div className="h-3 w-12 rounded-md bg-slate-200/30 mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
});

// Re-export extracted row components for backward compatibility
export { OrderRow, OrderRowSkeleton };

// OrderRow and OrderRowSkeleton extracted to ./order-row-list
