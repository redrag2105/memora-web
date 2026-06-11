"use client";

import { memo } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/shared/search-bar";
import { ViewToggle } from "@/components/shared/view-toggle";
import { FiltersBar } from "@/components/shared/filters/FiltersBar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SortOrderSelect } from "@/components/shared/SortOrderSelect";
import type { LicenseStatus, LicenseSortField, LicenseKey } from "@/types/license-types";
import { productTypeConfig } from "@/types/license-types";

// Icons
const FilterIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);

const SortIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 16 4 4 4-4" />
    <path d="M7 20V4" />
    <path d="m21 8-4-4-4 4" />
    <path d="M17 4v16" />
  </svg>
);


const DownloadIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" x2="12" y1="15" y2="3" />
  </svg>
);

const PlusIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14" />
    <path d="M12 5v14" />
  </svg>
);

interface LicenseFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  status: LicenseStatus | "all";
  onStatusChange: (status: LicenseStatus | "all") => void;
  productType: LicenseKey["productType"] | "all";
  onProductTypeChange: (type: LicenseKey["productType"] | "all") => void;
  sortField: LicenseSortField;
  sortOrder: "asc" | "desc";
  onSortChange: (field: LicenseSortField, order: "asc" | "desc") => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onGenerate: () => void;
}

export const LicenseFilters = memo(function LicenseFilters({
  searchQuery,
  onSearchChange,
  status,
  onStatusChange,
  productType,
  onProductTypeChange,
  sortField,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  onGenerate,
}: LicenseFiltersProps) {
  const left = (
    <>
      <SearchBar
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Search license keys..."
        className="flex-1 md:max-w-xs filter-element"
      />

      <div className="flex items-center gap-2 filter-element">
        <Select value={status} onValueChange={onStatusChange}>
          <SelectTrigger className="select-trigger h-10 w-[130px] bg-white/50 border-slate-200">
            <div className="flex items-center gap-2">
              <FilterIcon className="h-3.5 w-3.5 text-slate-500" />
              <SelectValue placeholder="Status" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="used">Used</SelectItem>
            <SelectItem value="revoked">Revoked</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>

        <Select value={productType} onValueChange={onProductTypeChange}>
          <SelectTrigger className="select-trigger h-10 w-[140px] bg-white/50 border-slate-200">
            <SelectValue placeholder="Product Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {Object.entries(productTypeConfig).map(([key, config]) => (
              <SelectItem key={key} value={key}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-3">
          <SortOrderSelect
            className="select-trigger"
            value={sortOrder === "desc" ? "newest" : "oldest"}
            onChange={(v) => onSortChange("createdAt", v === "newest" ? "desc" : "asc")}
          />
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

      <Button 
        onClick={onGenerate}
        className="h-10 gap-2 bg-orchid-main hover:bg-orchid-dark text-white shadow-md shadow-orchid-main/20 ml-2"
      >
        <PlusIcon className="h-4 w-4" />
        <span className="hidden sm:inline">Generate Batch</span>
      </Button>
    </>
  );

  return <FiltersBar left={left} right={right} />;
});
