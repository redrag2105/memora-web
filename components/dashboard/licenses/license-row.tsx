"use client";

import { memo, forwardRef, useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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

interface LicenseRowProps {
  license: LicenseKey;
  isSelected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onRevoke: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const LicenseRow = memo(forwardRef<HTMLDivElement, LicenseRowProps>(function LicenseRow({
  license,
  isSelected,
  onSelect,
  onRevoke,
  className,
  style
}, ref) {
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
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
      duration: 2000,
    });
  }, [license.code]);

  return (
    <div
      ref={ref}
      style={style}
      data-flip-id={`license-${license.id}`}
      className={cn(
        "license-row group relative flex items-center gap-4 px-4 py-3 cursor-pointer rounded-xl overflow-hidden",
        "bg-paper ring-1 ring-foreground/10",
        "transition-[background-color,box-shadow] duration-150 ease-out",
        "hover:bg-muted/50",
        isSelected && "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]",
        license.status === "revoked" && "opacity-70 grayscale",
        className
      )}
      onClick={handleCopy}
    >
      <div 
        onClick={handleCheckboxClick}
        className="shrink-0"
      >
        <Checkbox
          checked={isSelected}
          className={cn(
            "h-5 w-5 rounded-md border-2 data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main",
            isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity"
          )}
        />
      </div>

      {/* Code */}
      <div className="w-64 shrink-0 flex items-center gap-3">
        <span className="text-slate-400">
          <typeConfig.icon className="h-5 w-5" />
        </span>
        <span className="font-mono font-medium text-ink select-all group-hover:text-orchid-main transition-colors">
          {license.code}
        </span>
      </div>

      {/* Type */}
      <div className="w-32 shrink-0">
        <span className="text-sm text-slate-600 font-medium">{typeConfig.label}</span>
      </div>

      {/* Status */}
      <div className="w-40 shrink-0">
        <span className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border",
          statusConfig.bgColor,
          statusConfig.color
        )}>
          <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
          {statusConfig.label}
        </span>
      </div>

      {/* Created/Activated */}
      <div className="flex-1 min-w-30 text-sm text-slate-500">
        <div className="flex flex-col">
          <span>Created: {new Date(license.createdAt).toLocaleDateString()}</span>
          {license.activatedBy && (
            <span className="text-xs text-emerald-600">
              Activated by: {license.activatedBy.email}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="w-10 flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 opacity-0 group-hover:opacity-100 transition-all duration-200"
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
                onClick={(e) => { e.stopPropagation(); setShowRevokeDialog(true); }}
                className="text-red-600 focus:text-red-700 focus:bg-red-50"
              >
                <BanIcon className="mr-2 h-4 w-4" /> Revoke Key
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AlertDialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke License Key?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently revoke the license key
              and prevent it from being used or activated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => onRevoke(license.id)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Revoke Key
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}));

export const LicenseRowSkeleton = () => (
  <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white/40 border-[0.5px] border-slate-200/30 animate-pulse h-16">
    <div className="h-4 w-4 rounded-sm bg-slate-200/50" />
    <div className="h-4 w-48 rounded bg-slate-200/50" />
    <div className="h-4 w-32 rounded bg-slate-200/50" />
    <div className="h-4 w-32 rounded bg-slate-200/50" />
    <div className="h-4 flex-1 rounded bg-slate-200/50" />
  </div>
);
