"use client";

import { memo, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { OrderStatus } from "@/types/order-types";
import { useOrderBulkBar, useButtonPress } from "./use-order-animations";

// ============================================================================
// ICONS
// ============================================================================
const XIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const TagIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
);

// ============================================================================
// ORDER BULK ACTION BAR
// ============================================================================
export interface OrderBulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onBulkStatusChange: (status: OrderStatus) => void;
  className?: string;
}

export const OrderBulkActionBar = memo(function OrderBulkActionBar({
  selectedCount,
  onClearSelection,
  onBulkStatusChange,
  className,
}: OrderBulkActionBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const isVisible = selectedCount > 0;
  const { press, release } = useButtonPress();

  useOrderBulkBar(barRef, countRef, selectedCount, isVisible);

  return (
    <div
      ref={barRef}
      className={cn(
        "fixed bottom-6 left-1/2 -translate-x-1/2 z-50",
        "flex items-center gap-4 px-5 py-3 rounded-2xl",
        "bg-white/95 backdrop-blur-xl shadow-2xl",
        "border border-slate-200/50",
        className
      )}
      style={{ opacity: 0, visibility: "hidden", pointerEvents: isVisible ? "auto" : "none" }}
    >
      {/* Selection Count */}
      <div className="flex items-center gap-2 pr-4 border-r border-slate-200">
        <div className="flex items-center justify-center h-7 min-w-7 px-2 rounded-lg bg-orchid-main/10 text-orchid-main">
          <span ref={countRef} className="text-sm font-semibold tabular-nums">
            {selectedCount}
          </span>
        </div>
        <span className="text-sm text-slate-600 font-medium">selected</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button
          onClick={() => onBulkStatusChange("CANCELLED")}
          className={cn(
            "h-9 px-3 gap-2 rounded-xl text-sm font-medium",
            "bg-red-50 text-red-600 hover:bg-red-100",
            "transition-colors duration-200"
          )}
          variant="ghost"
        >
          <XIcon className="h-4 w-4" />
          Cancel Orders
        </Button>
      </div>

      {/* Clear */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onClearSelection}
        className="h-8 w-8 rounded-lg hover:bg-slate-100 ml-2"
        onMouseDown={(e) => press(e.currentTarget)}
        onMouseUp={(e) => release(e.currentTarget)}
        onMouseLeave={(e) => release(e.currentTarget)}
      >
        <XIcon className="text-slate-400" />
      </Button>
    </div>
  );
});
