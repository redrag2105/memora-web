"use client";

import { memo, forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { LicenseKey } from "@/types/license-types";
import { licenseStatusConfig, productTypeConfig } from "@/types/license-types";
import { toast } from "sonner";

// Icons
const MoreIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const CopyIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const BanIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="m4.9 4.9 14.2 14.2" />
  </svg>
);

interface LicenseCardProps {
  license: LicenseKey;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onRevoke: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const LicenseCard = memo(forwardRef<HTMLDivElement, LicenseCardProps>(function LicenseCard({
  license,
  isSelected,
  onSelect,
  onRevoke,
  className,
  style
}, ref) {
  const statusConfig = licenseStatusConfig[license.status];
  const typeConfig = productTypeConfig[license.productType];

  const handleCheckboxClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(license.id, !isSelected);
  }, [license.id, isSelected, onSelect]);

  const handleCopy = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(license.code);
    toast.success("Copied to clipboard", {
      description: license.code,
      icon: "📋",
      duration: 2000,
    });
  }, [license.code]);

  return (
    <div
      ref={ref}
      style={style}
      data-flip-id={`license-${license.id}`}
      className={cn(
        "license-card group relative flex flex-col p-5 rounded-2xl cursor-pointer overflow-hidden",
        "bg-paper ring-1 ring-foreground/10",
        "shadow-[0_2px_8px_-2px_rgba(20,40,29,0.08)]",
        "transition-[box-shadow,background-color] duration-150 ease-out",
        "hover:bg-muted/50 hover:-translate-y-0.5",
        isSelected && "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]",
        license.status === "revoked" && "opacity-60 grayscale-[0.5]",
        className
      )}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div 
          onClick={handleCheckboxClick}
          className="p-1 -m-1 cursor-pointer z-10"
        >
          <Checkbox
            checked={isSelected}
            className={cn(
              "h-5 w-5 rounded-md border-2 transition-opacity duration-150",
              "data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main",
              "opacity-0 group-hover:opacity-100 data-[state=checked]:opacity-100"
            )}
          />
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors opacity-0 group-hover:opacity-100 z-10"
            >
              <MoreIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={handleCopy}>
              <CopyIcon className="mr-2 h-4 w-4" /> Copy Code
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {license.status !== "revoked" && (
              <DropdownMenuItem 
                onClick={(e) => { e.stopPropagation(); onRevoke(license.id); }}
                className="text-red-600 focus:text-red-700 focus:bg-red-50"
              >
                <BanIcon className="mr-2 h-4 w-4" /> Revoke Key
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Code Display */}
      <div className="flex flex-col items-center text-center mb-5 group/code" onClick={handleCopy}>
        <div className="h-12 w-12 mb-3 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-orchid-main/80 shadow-sm group-hover/code:scale-110 transition-transform duration-300">
          <typeConfig.icon className="h-6 w-6" />
        </div>
        <div className="relative group-hover/code:text-orchid-main transition-colors duration-200">
          <h3 className="text-base font-mono font-bold text-ink tracking-wider mb-0.5 select-all">
            {license.code}
          </h3>
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">{typeConfig.label}</p>
        </div>
        
        <span className={cn(
          "mt-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border",
          statusConfig.bgColor,
          statusConfig.color
        )}>
          <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
          {statusConfig.label}
        </span>
      </div>

      {/* Meta Info */}
      <div className="mt-auto pt-3 border-t border-slate-100/60 flex items-center justify-between text-xs text-slate-500">
        <span>{new Date(license.createdAt).toLocaleDateString()}</span>
        {license.activatedBy ? (
          <span className="font-medium text-emerald-600 truncate max-w-25" title={license.activatedBy.email}>
            {license.activatedBy.email.split('@')[0]}
          </span>
        ) : (
          <span className="text-slate-400 italic">Unclaimed</span>
        )}
      </div>
      
      {/* Decorative background gradient */}
      <div className="absolute inset-0 bg-linear-to-tr from-transparent via-transparent to-slate-50/50 pointer-events-none" />
    </div>
  );
}));

export const LicenseCardSkeleton = () => (
  <div className="rounded-xl bg-paper ring-1 ring-foreground/10 animate-pulse p-5 h-55">
    <div className="flex justify-between mb-8">
      <div className="h-4 w-4 rounded bg-slate-200/50" />
      <div className="h-4 w-4 rounded bg-slate-200/50" />
    </div>
    <div className="flex flex-col items-center gap-3">
      <div className="h-12 w-12 rounded-full bg-slate-200/50" />
      <div className="h-4 w-32 rounded bg-slate-200/50" />
      <div className="h-3 w-16 rounded bg-slate-200/50" />
    </div>
  </div>
);
