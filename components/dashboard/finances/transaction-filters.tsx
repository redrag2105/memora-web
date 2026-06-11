"use client";

import { memo, useCallback } from "react";
import { cn } from "@/lib/utils";
import { SearchBar } from "@/components/shared/search-bar";
import { FiltersBar } from "@/components/shared/filters/FiltersBar";
import { Button } from "@/components/ui/button";
import { SortOrderSelect } from "@/components/shared/SortOrderSelect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TRANSACTION_STATUS_OPTIONS,
  FINANCE_METHOD_OPTIONS,
} from "@/constants/finance-constants";
import type { TransactionStatus, PaymentMethod } from "@/types/finance-types";
import { Download } from "lucide-react";

// ============================================================================
// PROPS
// ============================================================================
export interface TransactionFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  status: TransactionStatus | "all";
  onStatusChange: (value: TransactionStatus | "all") => void;
  method: PaymentMethod | "all";
  onMethodChange: (value: PaymentMethod | "all") => void;
  onExport?: () => void;
  sortOrder?: "newest" | "oldest";
  onSortChange?: (value: "newest" | "oldest") => void;
  className?: string;
}

// ============================================================================
// FILTER ICONS
// ============================================================================
const FilterIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46" />
  </svg>
);

const CreditCardIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
);

// ============================================================================
// COMPONENT
// ============================================================================
export const TransactionFilters = memo(function TransactionFilters({
  searchQuery,
  onSearchChange,
  status,
  onStatusChange,
  method,
  onMethodChange,
  onExport,
  sortOrder = "newest",
  onSortChange,
  className,
}: TransactionFiltersProps) {
  const left = (
    <>
      <div className="flex-1 min-w-50 max-w-sm">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Search by Transaction ID, Order, or Customer..."
        />
      </div>

      <Select value={status} onValueChange={(v) => onStatusChange(v as TransactionStatus | "all")}>
        <SelectTrigger
          className={cn(
            "h-9 w-44 rounded-xl text-sm",
            "bg-white/60 backdrop-blur-sm border-slate-200/50"
          )}
        >
          <FilterIcon className="mr-2 text-slate-400" />
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          {TRANSACTION_STATUS_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-sm">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={method} onValueChange={(v) => onMethodChange(v as PaymentMethod | "all")}>
        <SelectTrigger
          className={cn(
            "h-9 w-40 rounded-xl text-sm",
            "bg-white/60 backdrop-blur-sm border-slate-200/50"
          )}
        >
          <CreditCardIcon className="mr-2 text-slate-400" />
          <SelectValue placeholder="Method" />
        </SelectTrigger>
        <SelectContent>
          {FINANCE_METHOD_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-sm">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Move sort control to left group for consistent layout */}
      <div className="ml-2">
        <SortOrderSelect className="select-trigger" value={sortOrder ?? "newest"} onChange={onSortChange ?? (() => {})} />
      </div>
    </>
  );

  const right = (
    <>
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
          <Download className="h-4 w-4 text-slate-400" />
          Export CSV
        </Button>
      )}
    </>
  );

  return <FiltersBar className={cn("finance-toolbar", className)} left={left} right={right} />;
});
