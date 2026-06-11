import { memo, forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import type { Customer } from "@/types/customer-types";
import { customerStatusConfig } from "@/types/customer-types";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";

// Icons
const MoreIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const MailIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const PhoneIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const MessageSquareIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
  </svg>
);


const EyeIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

interface CustomerCardProps {
  customer: Customer;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onViewDetail: (customer: Customer) => void;
  onStatusChange: (id: string, status: Customer["status"]) => void;
  onContact: (customer: Customer) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const CustomerCard = memo(forwardRef<HTMLDivElement, CustomerCardProps>(function CustomerCard({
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

  const handleCheckboxClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(customer.id, !isSelected);
  }, [customer.id, isSelected, onSelect]);

  return (
    <div
      ref={ref}
      style={style}
      data-flip-id={`customer-${customer.id}`}
      className={cn(
        "customer-card group relative flex flex-col p-5 rounded-2xl cursor-pointer overflow-hidden",
        "bg-white/70 backdrop-blur-xl border-[0.5px] border-slate-200/50",
        "shadow-[0_2px_8px_-2px_rgba(20,40,29,0.08)]",
        "transition-[box-shadow,background-color] duration-150 ease-out",
        "hover:bg-white/95 hover:shadow-[0_4px_12px_-2px_rgba(20,40,29,0.12)]",
        isSelected && "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]",
        className
      )}
      onClick={() => onViewDetail(customer)}
    >
      {/* Header with Selection & Actions */}
      <div className="flex justify-between items-start mb-4">
        <div 
          onClick={handleCheckboxClick}
          className="p-1 -m-1 cursor-pointer"
        >
          <Checkbox
            checked={isSelected}
            className={cn(
              "data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main transition-opacity duration-200",
              isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            )}
          />
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors opacity-0 group-hover:opacity-100"
            >
              <MoreIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={() => onViewDetail(customer)}>
              <EyeIcon className="mr-2 h-4 w-4" /> View Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.open(`mailto:${customer.email}`)}>
              <MailIcon className="mr-2 h-4 w-4" /> Send Email
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onContact(customer)}>
              <MessageSquareIcon className="mr-2 h-4 w-4" /> Contact
            </DropdownMenuItem>
            
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Avatar & Info */}
      <div className="flex flex-col items-center text-center mb-5">
        <Avatar className="h-16 w-16 mb-3 border-2 border-white shadow-sm">
          <AvatarImage src={customer.avatar} alt={customer.name} />
          <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-lg font-medium">
            {customer.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <h3 className="text-base font-semibold text-ink mb-0.5">{customer.name}</h3>
        <p className="text-xs text-slate-500 font-medium">{customer.email}</p>
        
        <div className="mt-3">
          <UnifiedBadge kind="status" value={customer.status}>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
              {statusConfig.label}
            </span>
          </UnifiedBadge>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-auto grid grid-cols-2 gap-px bg-slate-100/50 rounded-xl overflow-hidden border border-slate-100">
        <div className="bg-white/50 p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Orders</p>
          <p className="text-sm font-bold text-ink tabular-nums">{customer.totalOrders}</p>
        </div>
        <div className="bg-white/50 p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Spent</p>
          <p className="text-sm font-bold text-ink tabular-nums">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(customer.totalSpent)}
          </p>
        </div>
      </div>
    </div>
  );
}));

export const CustomerCardSkeleton = () => (
  <div className="rounded-2xl bg-white/60 border border-slate-200/30 animate-pulse p-5">
    <div className="flex justify-between mb-4">
      <div className="h-4 w-4 rounded bg-slate-200/50" />
      <div className="h-4 w-4 rounded bg-slate-200/50" />
    </div>
    <div className="flex flex-col items-center mb-5">
      <div className="h-16 w-16 rounded-full bg-slate-200/50 mb-3" />
      <div className="h-4 w-32 rounded bg-slate-200/50 mb-1" />
      <div className="h-3 w-40 rounded bg-slate-200/40 mb-3" />
      <div className="h-5 w-20 rounded-full bg-slate-200/40" />
    </div>
    <div className="h-12 w-full rounded-xl bg-slate-200/40" />
  </div>
);