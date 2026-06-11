"use client";

import React, { memo } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ViewToggleProps {
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  className?: string;
  size?: "sm" | "md";
}

const GridIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="14" y="14" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
  </svg>
);

const ListIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

export const ViewToggle = memo(function ViewToggle({
  viewMode,
  onViewModeChange,
  className,
  size = "sm",
}: ViewToggleProps) {
  const buttonSize = size === "md" ? "default" : "sm";

  return (
    <div className={cn("inline-flex items-center rounded-lg", className)}>
      <Button
        variant="ghost"
        size={buttonSize}
        onClick={() => onViewModeChange("grid")}
        className={cn(
          "h-8 w-8 p-0",
          viewMode === "grid"
            ? "bg-white shadow-sm text-orchid-main"
            : "text-slate-500 hover:text-slate-700"
        )}
        aria-label="Grid view"
      >
        <GridIcon className="h-4 w-4" />
      </Button>

      <Button
        variant="ghost"
        size={buttonSize}
        onClick={() => onViewModeChange("list")}
        className={cn(
          "h-8 w-8 p-0",
          viewMode === "list"
            ? "bg-white shadow-sm text-orchid-main"
            : "text-slate-500 hover:text-slate-700"
        )}
        aria-label="List view"
      >
        <ListIcon className="h-4 w-4" />
      </Button>
    </div>
  );
});

export default ViewToggle;
