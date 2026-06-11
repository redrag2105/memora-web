"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

// ============================================================================
// PAGINATION
// ============================================================================
interface OrderPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const OrderPagination = memo(function OrderPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: OrderPaginationProps) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  if (totalPages <= 1) return null;

  // Generate page numbers to show
  const pages: (number | "ellipsis")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push("ellipsis");
    for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
      pages.push(i);
    }
    if (currentPage < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-between pt-4">
      {/* Item count */}
      <p className="text-sm text-slate-500">
        Showing{" "}
        <span className="font-semibold text-ink tabular-nums">{startItem}</span>
        {" "}&ndash;{" "}
        <span className="font-semibold text-ink tabular-nums">{endItem}</span>
        {" "}of{" "}
        <span className="font-semibold text-ink tabular-nums">{totalItems}</span>
      </p>

      {/* Page controls */}
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-8 w-8 rounded-lg"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
        </Button>

        {pages.map((page, idx) =>
          page === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-1.5 text-sm text-slate-400">
              &hellip;
            </span>
          ) : (
            <Button
              key={page}
              variant="ghost"
              size="icon"
              onClick={() => onPageChange(page)}
              className={cn(
                "h-8 w-8 rounded-lg text-sm font-medium",
                page === currentPage
                  ? "bg-orchid-main/10 text-orchid-main hover:bg-orchid-main/15"
                  : "text-slate-500 hover:text-ink"
              )}
            >
              {page}
            </Button>
          )
        )}

        <Button
          variant="ghost"
          size="icon"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-8 w-8 rounded-lg"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
        </Button>
      </div>
    </div>
  );
});
