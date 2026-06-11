"use client";

import { memo, forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Customer } from "@/types/customer-types";
import { customerStatusConfig } from "@/types/customer-types";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";

// Icons
const MoreHorizontalIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const EyeIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const MessageSquareIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
  </svg>
);

interface CustomerRowProps {
  customer: Customer;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onViewDetail: (customer: Customer) => void;
  onStatusChange: (id: string, status: Customer["status"]) => void;
  onContact: (customer: Customer) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const CustomerRow = memo(forwardRef<HTMLDivElement, CustomerRowProps>(function CustomerRow({
  customer,
  isSelected,
  onSelect,
  onViewDetail,
  onStatusChange,
  onContact,
  className,
  style
}, ref) {
  const statusConfig = customerStatusConfig[customer.status];

  const handleCheckboxClick = useCallback(() => {
    onSelect(customer.id, !isSelected);
  }, [customer.id, isSelected, onSelect]);

  const handleRowClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return;
    onViewDetail(customer);
  }, [customer, onViewDetail]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div
      ref={ref}
      style={style}
      data-flip-id={`customer-${customer.id}`}
      className={cn(
        "customer-row customer-card group relative flex items-center gap-4 px-4 py-3 cursor-pointer",
        "rounded-xl bg-white/60 backdrop-blur-sm border-[0.5px] border-slate-200/40",
        "transition-[background-color,box-shadow] duration-150 ease-out",
        "hover:bg-white/95 hover:shadow-[0_2px_8px_-2px_rgba(20,40,29,0.1)]",
        isSelected && "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]",
        className
      )}
      onClick={handleRowClick}
    >
      <Checkbox
        checked={isSelected}
        onCheckedChange={handleCheckboxClick}
        className={cn(
          "h-4 w-4 border-2",
          "data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main"
        )}
      />

      {/* Customer Info */}
      <div className="flex items-center gap-3 w-64 shrink-0">
        <Avatar className="h-9 w-9 border border-white shadow-sm">
          <AvatarImage src={customer.avatar} alt={customer.name} />
          <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-xs font-semibold">
            {customer.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{customer.name}</p>
          <p className="text-xs text-slate-400 truncate">{customer.email}</p>
        </div>
      </div>

      {/* Status */}
      <div className="w-32 shrink-0">
        <UnifiedBadge kind="status" value={customer.status} className="inline-flex items-center">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
            {statusConfig.label}
          </span>
        </UnifiedBadge>
      </div>

      {/* Join Date */}
      <div className="flex-1 min-w-30">
        <p className="text-sm text-slate-600">{formatDate(customer.joinDate)}</p>
      </div>

      {/* Orders */}
      <div className="w-24 shrink-0 text-center">
        <span className="text-sm font-medium text-ink">{customer.totalOrders}</span>
      </div>

      {/* Spent */}
      <div className="w-32 shrink-0 text-right font-mono text-sm text-ink">
        {formatCurrency(customer.totalSpent)}
      </div>

      {/* Actions */}
      <div className="w-10 flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 opacity-0 group-hover:opacity-100 transition-all duration-200"
            >
              <MoreHorizontalIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={() => onViewDetail(customer)}>
              <EyeIcon className="mr-2 h-4 w-4" /> View Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onContact(customer)}>
              <MessageSquareIcon className="mr-2 h-4 w-4" /> Contact
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}));

export const CustomerRowSkeleton = () => (
  <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white/40 border-[0.5px] border-slate-200/30 animate-pulse">
    <div className="h-4 w-4 rounded-sm bg-slate-200/50" />
    <div className="flex items-center gap-3 w-64 shrink-0">
      <div className="h-9 w-9 rounded-full bg-slate-200/50" />
      <div>
        <div className="h-3.5 w-24 rounded bg-slate-200/50 mb-1" />
        <div className="h-3 w-32 rounded bg-slate-200/40" />
      </div>
    </div>
    <div className="w-32 shrink-0"><div className="h-6 w-20 rounded-full bg-slate-200/40" /></div>
    <div className="flex-1"><div className="h-3.5 w-24 rounded bg-slate-200/40" /></div>
    <div className="w-24 text-center"><div className="h-3.5 w-8 mx-auto rounded bg-slate-200/40" /></div>
    <div className="w-32 text-right"><div className="h-3.5 w-16 ml-auto rounded bg-slate-200/40" /></div>
    <div className="w-10" />
  </div>
);