"use client";

import { memo } from "react";
// Link removed: categories management removed
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/shared/search-bar";
import { ViewToggle } from "@/components/shared/view-toggle";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FiltersBar } from "@/components/shared/filters/FiltersBar";
import type {
  ProductPublishFilter,
  ProductStockFilter,
  SortField,
  SortOrder,
} from "@/types/product-types";

// ============================================================================
// ICONS
// ============================================================================
const SearchIcon = ({ className }: { className?: string }) => (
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
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);


const PlusIcon = ({ className }: { className?: string }) => (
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
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const XIcon = ({ className }: { className?: string }) => (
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
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// TagIcon removed (categories management removed)

const FilterIcon = ({ className }: { className?: string }) => (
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
    <polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46" />
  </svg>
);

const PackageIcon = ({ className }: { className?: string }) => (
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
    <path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const SortIcon = ({ className }: { className?: string }) => (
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
    <path d="M3 6h18M6 12h12M9 18h6" />
  </svg>
);

const SortAscIcon = ({ className }: { className?: string }) => (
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
    <polyline points="18 15 12 9 6 15" />
  </svg>
);

const SortDescIcon = ({ className }: { className?: string }) => (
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
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

// ============================================================================
// FILTER OPTIONS
// ============================================================================
const PUBLISH_STATE_OPTIONS: { value: ProductPublishFilter | "all"; label: string }[] = [
  { value: "all", label: "All Publish States" },
  { value: "published", label: "Published" },
  { value: "unpublished", label: "Unpublished" },
];

const STOCK_LEVEL_OPTIONS: { value: ProductStockFilter | "all"; label: string }[] = [
  { value: "all", label: "All Stock Levels" },
  { value: "in_stock", label: "In Stock" },
  { value: "out_of_stock", label: "Out of Stock" },
];

const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "price", label: "Price" },
  { value: "stock", label: "Stock" },
  { value: "createdAt", label: "Date Added" },
];

// ============================================================================
// PRODUCT FILTERS COMPONENT
// ============================================================================
export interface ProductFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  publishState: ProductPublishFilter | "all";
  onPublishStateChange: (publishState: ProductPublishFilter | "all") => void;
  stockLevel: ProductStockFilter | "all";
  onStockLevelChange: (stockLevel: ProductStockFilter | "all") => void;
  sortField: SortField;
  sortOrder: SortOrder;
  onSortChange: (field: SortField, order: SortOrder) => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onAddProduct?: () => void;
  className?: string;
}

export const ProductFilters = memo(function ProductFilters({
  searchQuery,
  onSearchChange,
  publishState,
  onPublishStateChange,
  stockLevel,
  onStockLevelChange,
  sortField,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  onAddProduct,
  
  className,
}: ProductFiltersProps) {
  const left = (
    <>
      <SearchBar
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Search products..."
        className="flex-1 md:max-w-xs filter-element"
      />

      <Select value={publishState} onValueChange={(v) => onPublishStateChange(v as ProductPublishFilter | "all") }>
        <SelectTrigger className="select-trigger h-10 w-[190px] bg-white/50 border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <FilterIcon className="h-3.5 w-3.5 text-slate-500" />
            <SelectValue placeholder="Publish" className="truncate" />
          </div>
        </SelectTrigger>
        <SelectContent>
          {PUBLISH_STATE_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-sm">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={stockLevel} onValueChange={(v) => onStockLevelChange(v as ProductStockFilter | "all") }>
        <SelectTrigger className="select-trigger h-10 w-[180px] bg-white/50 border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <PackageIcon className="h-3.5 w-3.5 text-slate-500" />
            <SelectValue placeholder="Stock" className="truncate" />
          </div>
        </SelectTrigger>
        <SelectContent>
          {STOCK_LEVEL_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-sm">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/60 backdrop-blur-sm border border-slate-200/50">
          <Select
            value={sortField}
            onValueChange={(v) => onSortChange(v as SortField, sortOrder)}
          >
            <SelectTrigger className="select-trigger h-10 w-[160px] px-3 bg-transparent border-none">
              <div className="flex items-center gap-2">
                <SortIcon className="text-slate-500 h-3.5 w-3.5" />
                <SelectValue placeholder="Sort by" />
              </div>
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-sm">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            onClick={() => onSortChange(sortField, sortOrder === "asc" ? "desc" : "asc")}
            className={cn(
              "h-8 w-8 flex items-center justify-center rounded-md",
              "text-slate-500 hover:bg-slate-100 hover:text-slate-700",
              "transition-colors duration-150"
            )}
            title={sortOrder === "asc" ? "Ascending" : "Descending"}
          >
            {sortOrder === "asc" ? <SortAscIcon /> : <SortDescIcon />}
          </button>
        </div>

      </div>
    </>
  );

  const right = (
    <>
      <div className="flex items-center gap-3">
        <ViewToggle
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          className="flex items-center gap-2 rounded-lg border border-ink/6 bg-white/70 p-1.5"
        />

        

        <Button
          onClick={onAddProduct}
          className={cn(
            "h-9 px-4 gap-2 rounded-xl",
            "bg-orchid-main hover:bg-orchid-deep text-white text-sm",
            "transition-shadow duration-150",
            "hover:shadow-[0_4px_12px_-2px_rgba(159,95,128,0.2)]"
          )}
        >
          <PlusIcon />
          Add Product
        </Button>
      </div>
    </>
  );

  return <FiltersBar left={left} right={right} className={className} />;
});

// View toggle is now shared at components/shared/view-toggle.tsx

// ============================================================================
// SORT OPTIONS DROPDOWN (Legacy component - kept for backwards compatibility)
// ============================================================================
export interface SortOption {
  value: string;
  label: string;
}

const LEGACY_SORT_OPTIONS: SortOption[] = [
  { value: "name-asc", label: "Name A-Z" },
  { value: "name-desc", label: "Name Z-A" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "stock-asc", label: "Stock: Low to High" },
  { value: "stock-desc", label: "Stock: High to Low" },
  { value: "updated-desc", label: "Recently Updated" },
];

export interface ProductSortProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const ProductSort = memo(function ProductSort({
  value,
  onChange,
  className,
}: ProductSortProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn(
          "h-9 w-44 rounded-xl text-sm",
          "bg-white/60 backdrop-blur-sm border-slate-200/50",
          className
        )}
      >
        <span className="text-slate-500 mr-1">Sort:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LEGACY_SORT_OPTIONS.map((opt) => (
          <SelectItem key={opt.value} value={opt.value} className="text-sm">
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
});
