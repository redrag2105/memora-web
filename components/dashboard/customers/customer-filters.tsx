"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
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
import type { CustomerStatus, CustomerSortField, SortOrder } from "@/types/customer-types";

// ============================================================================
// ICONS
// ============================================================================
const SearchIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);


const XIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const FilterIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46" />
  </svg>
);

const SortIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18M6 12h12M9 18h6" />
  </svg>
);

const SortAscIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="18 15 12 9 6 15" />
  </svg>
);

const SortDescIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

// ============================================================================
// PROPS
// ============================================================================
export interface CustomerFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  status: CustomerStatus | "all";
  onStatusChange: (value: CustomerStatus | "all") => void;
  sortField: CustomerSortField;
  sortOrder: SortOrder;
  onSortChange: (field: CustomerSortField, order: SortOrder) => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  className?: string;
}

const SORT_OPTIONS: { value: CustomerSortField; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "totalSpent", label: "Total Spent" },
  { value: "totalOrders", label: "Total Orders" },
  { value: "joinDate", label: "Join Date" },
  { value: "lastOrderDate", label: "Last Order" },
];

export const CustomerFilters = memo(function CustomerFilters({
  searchQuery,
  onSearchChange,
  status,
  onStatusChange,
  sortField,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  className,
}: CustomerFiltersProps) {
  const left = (
    <>
      <SearchBar
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Search customers..."
        className="flex-1 md:max-w-xs filter-element"
      />

      <Select value={status} onValueChange={(v) => onStatusChange(v as CustomerStatus | "all") }>
        <SelectTrigger className="select-trigger h-10 w-32.5 bg-white/50 border-slate-200">
          <div className="flex items-center gap-2">
            <FilterIcon className="h-3.5 w-3.5 text-slate-500" />
            <SelectValue placeholder="Status" />
          </div>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Status</SelectItem>
          <SelectItem value="active">Active</SelectItem>
          <SelectItem value="inactive">Inactive</SelectItem>
          <SelectItem value="banned">Banned</SelectItem>
        </SelectContent>
      </Select>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/60 backdrop-blur-sm border border-slate-200/50">
          <Select
            value={sortField}
            onValueChange={(v) => onSortChange(v as CustomerSortField, sortOrder)}
          >
            <SelectTrigger className="select-trigger h-10 w-40 px-3 bg-transparent border-none">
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
      <ViewToggle
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        className="flex items-center gap-2 rounded-lg border border-ink/6 bg-white/70 p-1.5"
      />
    </>
  );

  return <FiltersBar left={left} right={right} className={className} />;
});

// view toggle is shared at components/shared/view-toggle.tsx