"use client";

import { memo } from "react";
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
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from "@/constants/order-constants";
import type {
  OrderStatus,
  PaymentMethod,
  OrderSortField,
  SortOrder,
} from "@/types/order-types";
import { orderSortFieldLabels } from "@/types/order-types";

// ============================================================================
// ICONS - Matching ProductFilters style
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

const CreditCardIcon = ({ className }: { className?: string }) => (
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
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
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

const DownloadIcon = ({ className }: { className?: string }) => (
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
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

// ============================================================================
// SORT OPTIONS
// ============================================================================
const SORT_OPTIONS: { value: OrderSortField; label: string }[] = (
  Object.entries(orderSortFieldLabels) as [OrderSortField, string][]
).map(([value, label]) => ({ value, label }));

// ============================================================================
// PROPS
// ============================================================================
export interface OrderFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  status: OrderStatus | "all";
  onStatusChange: (value: OrderStatus | "all") => void;
  paymentMethod: PaymentMethod | "all";
  onPaymentMethodChange: (value: PaymentMethod | "all") => void;
  sortField: OrderSortField;
  sortOrder: SortOrder;
  onSortChange: (field: OrderSortField, order: SortOrder) => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onExport?: () => void;
  hideStatusFilter?: boolean;
  className?: string;
}

// ============================================================================
// ORDER FILTERS COMPONENT - Matching ProductFilters layout
// ============================================================================
export const OrderFilters = memo(function OrderFilters({
  searchQuery,
  onSearchChange,
  status,
  onStatusChange,
  paymentMethod,
  onPaymentMethodChange,
  sortField,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  onExport,
  hideStatusFilter = false,
  className,
}: OrderFiltersProps) {
  const left = (
    <>
      <SearchBar
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Search orders..."
        className="flex-1 md:max-w-xs filter-element"
      />

      {!hideStatusFilter && (
        <Select value={status} onValueChange={(v) => onStatusChange(v as OrderStatus | "all") }>
          <SelectTrigger className="select-trigger h-10 w-[130px] bg-white/50 border-slate-200">
            <div className="flex items-center gap-2">
              <FilterIcon className="h-3.5 w-3.5 text-slate-500" />
              <SelectValue placeholder="Status" />
            </div>
          </SelectTrigger>
          <SelectContent>
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-sm">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select value={paymentMethod} onValueChange={(v) => onPaymentMethodChange(v as PaymentMethod | "all") }>
        <SelectTrigger className="select-trigger h-10 w-[140px] bg-white/50 border-slate-200">
          <div className="flex items-center gap-2">
            <CreditCardIcon className="h-3.5 w-3.5 text-slate-500" />
            <SelectValue placeholder="Payment" />
          </div>
        </SelectTrigger>
        <SelectContent>
          {PAYMENT_METHOD_OPTIONS.map((opt) => (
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
            onValueChange={(v) => onSortChange(v as OrderSortField, sortOrder)}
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

        {onExport && (
          <Button
            onClick={onExport}
            variant="outline"
            className={cn(
              "h-9 px-3 gap-2 rounded-xl text-sm",
              "border-slate-200/50 text-slate-600 hover:text-ink",
              "transition-colors duration-150"
            )}
          >
            <DownloadIcon className="text-slate-400" />
            Export
          </Button>
        )}
      </div>
    </>
  );

  return <FiltersBar left={left} right={right} className={className} />;
});


