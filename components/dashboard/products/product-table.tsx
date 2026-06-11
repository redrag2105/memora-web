"use client";

import { memo, forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { ProductRow, ProductRowSkeleton } from "./product-card";
import type { Product as Product } from "@/types/product-types";

// ============================================================================
// PRODUCT TABLE COMPONENT - List View with Headers
// ============================================================================
export interface ProductTableProps {
  products: Product[];
  isLoading?: boolean;
  selectedIds: Set<string>;
  onSelectionChange: (id: string, selected: boolean) => void;
  onSelectAll: (selected: boolean) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onViewDetail?: (product: Product) => void;
  onStockEntry?: (product: Product) => void;
  className?: string;
}

export const ProductTable = memo(
  forwardRef<HTMLDivElement, ProductTableProps>(function ProductTable(
    {
      products,
      isLoading = false,
      selectedIds,
      onSelectionChange,
      onSelectAll,
      onEdit,
      onDelete,
      onViewDetail,
      onStockEntry,
      className,
    },
    ref,
  ) {
    const allSelected =
      products.length > 0 && selectedIds.size === products.length;
    const someSelected =
      selectedIds.size > 0 && selectedIds.size < products.length;

    const handleSelectAll = useCallback(() => {
      if (allSelected || someSelected) {
        onSelectAll(false);
      } else {
        onSelectAll(true);
      }
    }, [allSelected, someSelected, onSelectAll]);

    if (isLoading) {
      return (
        <div ref={ref} className={cn("space-y-2", className)}>
          {Array.from({ length: 6 }).map((_, i) => (
            <ProductRowSkeleton key={i} />
          ))}
        </div>
      );
    }

    if (products.length === 0) {
      return (
        <div
          ref={ref}
          className={cn(
            "empty-state flex flex-col items-center justify-center py-16",
            className,
          )}
        >
          <div className="mb-4 rounded-2xl bg-white/50 p-6 backdrop-blur-sm">
            <svg
              className="h-12 w-12 text-slate-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
              <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </div>
          <h3 className="mb-1 text-lg font-semibold text-ink">
            No products found
          </h3>
          <p className="max-w-sm text-center text-sm text-slate-500">
            Try adjusting your filters or add a new product to get started.
          </p>
        </div>
      );
    }

    return (
      <div ref={ref} className={cn("space-y-1", className)}>
        {/* Table Header */}
        <div className="flex items-center gap-4 rounded-xl bg-slate-50/50 px-4 py-2 text-xs font-medium tracking-wider text-slate-500 uppercase">
          <Checkbox
            checked={
              allSelected ? true : someSelected ? "indeterminate" : false
            }
            onCheckedChange={handleSelectAll}
            className="h-4.5 w-4.5 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main data-[state=indeterminate]:border-orchid-main data-[state=indeterminate]:bg-orchid-main"
          />
          <div className="w-12" /> {/* Image spacer */}
          <div className="flex-1">Product</div>
          <div className="w-24 text-right">Price</div>
          <div className="w-20 text-right">Stock</div>
          <div className="w-24">Status</div>
          <div className="w-8" /> {/* Actions spacer */}
        </div>

        {/* Product Rows */}
        {products.map((product) => (
          <ProductRow
            key={product.id}
            product={product}
            isSelected={selectedIds.has(product.id)}
            onSelect={onSelectionChange}
            onEdit={onEdit}
            onDelete={onDelete}
            onViewDetail={onViewDetail}
            onStockEntry={onStockEntry}
          />
        ))}
      </div>
    );
  }),
);
