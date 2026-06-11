"use client";

import { memo, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { gsap, ScrambleTextPlugin } from "@/lib/gsap-setup";
import { SCRAMBLE_CHARS_NUMERIC } from "@/lib/gsap-setup";
import type { ProductStatus } from "@/types/product-types";

// ============================================================================
// ICONS
// ============================================================================
const XIcon = ({ className }: { className?: string }) => (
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
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const TrashIcon = ({ className }: { className?: string }) => (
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
    <polyline points="3,6 5,6 21,6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const EditIcon = ({ className }: { className?: string }) => (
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
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const TagIcon = ({ className }: { className?: string }) => (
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
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
);

// ============================================================================
// BULK ACTION BAR COMPONENT
// ============================================================================
export interface BulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onBulkStatusChange?: (status: ProductStatus) => void;
  onBulkEdit?: () => void;
  onBulkDelete: () => void;
  showStatusChange?: boolean;
  editLabel?: string;
  deleteLabel?: string;
  className?: string;
}

export const BulkActionBar = memo(function BulkActionBar({
  selectedCount,
  onClearSelection,
  onBulkStatusChange,
  onBulkEdit,
  onBulkDelete,
  showStatusChange = true,
  editLabel = "Edit",
  deleteLabel = "Delete",
  className,
}: BulkActionBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const prevCountRef = useRef(selectedCount);
  const isVisibleRef = useRef(false);
  const isVisible = selectedCount > 0;

  // Keep bar mounted, just animate visibility with autoAlpha + yPercent
  // This eliminates mount/unmount latency
  useEffect(() => {
    if (!barRef.current) return;

    const wasVisible = isVisibleRef.current;
    isVisibleRef.current = isVisible;

    if (isVisible && !wasVisible) {
      // Slide up from bottom — fast for instant feel
      gsap.killTweensOf(barRef.current);
      gsap.set(barRef.current, { yPercent: 100, autoAlpha: 0 });
      gsap.to(barRef.current, {
        yPercent: 0,
        autoAlpha: 1,
        duration: 0.15,
        ease: "power3.out",
        force3D: true,
      });
    } else if (!isVisible && wasVisible) {
      gsap.killTweensOf(barRef.current);
      gsap.to(barRef.current, {
        yPercent: 100,
        autoAlpha: 0,
        duration: 0.12,
        ease: "power2.in",
        force3D: true,
      });
    }
  }, [isVisible]);

  // ScrambleText effect on count change
  useEffect(() => {
    if (!countRef.current || selectedCount === prevCountRef.current) return;
    prevCountRef.current = selectedCount;

    gsap.to(countRef.current, {
      duration: 0.35,
      scrambleText: {
        text: String(selectedCount),
        chars: SCRAMBLE_CHARS_NUMERIC,
        speed: 0.8,
      },
      ease: "none",
    });
  }, [selectedCount]);

  // Button press animation
  const handleButtonPress = useCallback((button: HTMLElement) => {
    gsap.to(button, {
      scale: 0.96,
      duration: 0.1,
      ease: "power2.out",
    });
  }, []);

  const handleButtonRelease = useCallback((button: HTMLElement) => {
    gsap.to(button, {
      scale: 1,
      duration: 0.2,
      ease: "back.out(1.4)",
    });
  }, []);

  return (
    <div
      ref={barRef}
      className={cn(
        "fixed bottom-6 left-1/2 -translate-x-1/2 z-50",
        "flex items-center gap-4 px-5 py-3 rounded-2xl",
        "bg-white/95 backdrop-blur-xl shadow-2xl",
        "border border-slate-200/50",
        className
      )}
      style={{ opacity: 0, visibility: "hidden", pointerEvents: isVisible ? "auto" : "none" }}
    >
      {/* Selection Count */}
      <div className="flex items-center gap-2 pr-4 border-r border-slate-200">
        <div className="flex items-center justify-center h-7 min-w-7 px-2 rounded-lg bg-orchid-main/10 text-orchid-main">
          <span ref={countRef} className="text-sm font-semibold tabular-nums">
            {selectedCount}
          </span>
        </div>
        <span className="text-sm text-slate-600 font-medium">selected</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Change Status */}
        {showStatusChange && onBulkStatusChange && (
          <Select onValueChange={(v) => onBulkStatusChange(v as ProductStatus)}>
            <SelectTrigger
              className={cn(
                "bulk-action-btn h-9 px-3 gap-2 rounded-xl text-sm",
                "bg-slate-50 border-slate-200/50 hover:bg-slate-100",
                "transition-colors duration-200"
              )}
            >
              <TagIcon className="text-slate-500" />
              <SelectValue placeholder="Change Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Set Active</SelectItem>
              <SelectItem value="draft">Set as Draft</SelectItem>
            </SelectContent>
          </Select>
        )}

        {/* Edit - Only show for single selection */}
        {selectedCount === 1 && (
          <Button
            variant="outline"
            size="sm"
            onClick={onBulkEdit}
            disabled={!onBulkEdit}
            className={cn(
              "bulk-action-btn h-9 px-3 gap-2 rounded-xl text-sm",
              "bg-slate-50 border-slate-200/50 hover:bg-slate-100"
            )}
            onMouseDown={(e) => handleButtonPress(e.currentTarget)}
            onMouseUp={(e) => handleButtonRelease(e.currentTarget)}
            onMouseLeave={(e) => handleButtonRelease(e.currentTarget)}
          >
            <EditIcon className="text-slate-500" />
            {editLabel}
          </Button>
        )}

        {/* Delete */}
        <Button
          variant="outline"
          size="sm"
          onClick={onBulkDelete}
          className={cn(
            "bulk-action-btn h-9 px-3 gap-2 rounded-xl text-sm",
            "bg-red-50 border-red-200/50 text-red-600",
            "hover:bg-red-100 hover:border-red-300"
          )}
          onMouseDown={(e) => handleButtonPress(e.currentTarget)}
          onMouseUp={(e) => handleButtonRelease(e.currentTarget)}
          onMouseLeave={(e) => handleButtonRelease(e.currentTarget)}
        >
          <TrashIcon className="text-red-500" />
          {deleteLabel}
        </Button>
      </div>

      {/* Clear Selection */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onClearSelection}
        className="h-8 w-8 rounded-lg hover:bg-slate-100 ml-2"
        onMouseDown={(e) => handleButtonPress(e.currentTarget)}
        onMouseUp={(e) => handleButtonRelease(e.currentTarget)}
        onMouseLeave={(e) => handleButtonRelease(e.currentTarget)}
      >
        <XIcon className="text-slate-400" />
      </Button>
    </div>
  );
});

// ============================================================================
// DELETE CONFIRMATION DIALOG CONTENT
// ============================================================================
export interface DeleteConfirmationProps {
  count: number;
  productNames?: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeleteConfirmationContent = memo(function DeleteConfirmationContent({
  count,
  productNames = [],
  onConfirm,
  onCancel,
}: DeleteConfirmationProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="dialog-content-item space-y-4">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-ink">
          Delete {count} {count === 1 ? "Product" : "Products"}?
        </h3>
        <p className="text-sm text-slate-500">
          This action cannot be undone. The following products will be permanently removed:
        </p>

        {productNames.length > 0 && productNames.length <= 5 && (
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-1 pt-2">
            {productNames.map((name, i) => (
              <li key={i} className="truncate">{name}</li>
            ))}
          </ul>
        )}

        {productNames.length > 5 && (
          <p className="text-sm text-slate-500 pt-2">
            {productNames.slice(0, 3).join(", ")} and {productNames.length - 3} more...
          </p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button
          variant="outline"
          onClick={onCancel}
          className="rounded-xl"
        >
          Cancel
        </Button>
        <Button
          ref={confirmBtnRef}
          onClick={onConfirm}
          className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
        >
          Delete {count === 1 ? "Product" : "Products"}
        </Button>
      </div>
    </div>
  );
});
