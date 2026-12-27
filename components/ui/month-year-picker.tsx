"use client";

import * as React from "react";
import { memo, useRef, useState, useCallback, useMemo } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ============================================================================
// TYPES & CONSTANTS
// ============================================================================

interface MonthYearPickerProps {
  selectedMonth: number; // 0-11
  selectedYear: number; // e.g., 2025
  onSelect: (month: number, year: number) => void;
  minYear?: number;
  maxYear?: number;
  maxMonth?: number; // For current month restriction
  maxMonthYear?: number; // Year of maxMonth
  disabled?: boolean;
  className?: string;
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const MONTH_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// ============================================================================
// GLASSMORPHIC NAV CHEVRON - Smaller, more elegant
// ============================================================================

interface YearNavButtonProps {
  direction: "prev" | "next";
  onClick: () => void;
  disabled?: boolean;
}

const YearNavButton = memo(function YearNavButton({
  direction,
  onClick,
  disabled = false,
}: YearNavButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { contextSafe } = useGSAP({ scope: buttonRef });

  const handleClick = useCallback(() => {
    if (disabled || !buttonRef.current) return;
    
    const animate = contextSafe(() => {
      gsap.timeline()
        .to(buttonRef.current, {
          scale: 0.85,
          duration: 0.08,
          ease: "power2.in",
        })
        .to(buttonRef.current, {
          scale: 1,
          duration: 0.25,
          ease: "back.out(1.7)",
        });
    });
    
    animate();
    onClick();
  }, [contextSafe, disabled, onClick]);

  return (
    <button
      ref={buttonRef}
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-200",
        "bg-white/60 backdrop-blur-sm",
        disabled
          ? "cursor-not-allowed opacity-30 border-slate-200/30"
          : "cursor-pointer border-(--memora-navy)/15 hover:border-(--memora-navy)/40 hover:bg-(--memora-navy)/5 hover:shadow-sm"
      )}
    >
      <svg
        className="h-3 w-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke={disabled ? "#94a3b8" : "#059669"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {direction === "prev" ? (
          <path d="M15 18l-6-6 6-6" />
        ) : (
          <path d="M9 18l6-6-6-6" />
        )}
      </svg>
    </button>
  );
});

// ============================================================================
// MONTH BUTTON - With GSAP micro-interactions
// ============================================================================

interface MonthButtonProps {
  month: number;
  year: number;
  selected: boolean;
  disabled: boolean;
  onSelect: (month: number) => void;
}

const MonthButton = memo(function MonthButton({
  month,
  selected,
  disabled,
  onSelect,
}: MonthButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { contextSafe } = useGSAP({ scope: buttonRef });

  const handleClick = useCallback(() => {
    if (disabled || !buttonRef.current) return;
    
    const animate = contextSafe(() => {
      gsap.timeline()
        .to(buttonRef.current, {
          scale: 0.9,
          duration: 0.1,
          ease: "power2.in",
        })
        .to(buttonRef.current, {
          scale: 1,
          duration: 0.3,
          ease: "back.out(2)",
        });
    });
    
    animate();
    onSelect(month);
  }, [contextSafe, disabled, month, onSelect]);

  const handleMouseEnter = useCallback(() => {
    if (disabled || selected || !buttonRef.current) return;
    
    const animate = contextSafe(() => {
      gsap.to(buttonRef.current, {
        scale: 1.08,
        duration: 0.2,
        ease: "power2.out",
      });
    });
    
    animate();
  }, [contextSafe, disabled, selected]);

  const handleMouseLeave = useCallback(() => {
    if (!buttonRef.current) return;
    
    const animate = contextSafe(() => {
      gsap.to(buttonRef.current, {
        scale: 1,
        duration: 0.15,
        ease: "power2.out",
      });
    });
    
    animate();
  }, [contextSafe]);

  return (
    <button
      ref={buttonRef}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      disabled={disabled}
      className={cn(
        "h-8 w-full rounded-lg text-xs font-medium transition-colors duration-150",
        "will-change-transform",
        selected
          ? "bg-(--memora-navy) text-white shadow-sm shadow-(--memora-navy)/30"
          : disabled
            ? "cursor-not-allowed text-slate-300"
            : "text-slate-600 hover:bg-(--memora-navy)/5 hover:text-(--memora-navy)"
      )}
    >
      {MONTHS[month]}
    </button>
  );
});

// ============================================================================
// MONTH YEAR PICKER - Glassmorphism styled picker
// ============================================================================

export const MonthYearPicker = memo(function MonthYearPicker({
  selectedMonth,
  selectedYear,
  onSelect,
  minYear = 2020,
  maxYear = new Date().getFullYear(),
  maxMonth = new Date().getMonth(),
  maxMonthYear = new Date().getFullYear(),
  disabled = false,
  className,
}: MonthYearPickerProps) {
  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(selectedYear);
  const contentRef = useRef<HTMLDivElement>(null);

  // Reset display year when picker opens
  React.useEffect(() => {
    if (open) {
      setDisplayYear(selectedYear);
    }
  }, [open, selectedYear]);

  // GSAP entrance animation for popover content
  useGSAP(
    () => {
      if (!open || !contentRef.current) return;
      
      const monthButtons = contentRef.current.querySelectorAll("[data-month-btn]");
      
      gsap.fromTo(
        monthButtons,
        { autoAlpha: 0, y: 8, scale: 0.9 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.3,
          ease: "power3.out",
          stagger: 0.02,
        }
      );
    },
    { scope: contentRef, dependencies: [open, displayYear] }
  );

  const handlePrevYear = useCallback(() => {
    setDisplayYear((prev) => Math.max(prev - 1, minYear));
  }, [minYear]);

  const handleNextYear = useCallback(() => {
    setDisplayYear((prev) => Math.min(prev + 1, maxYear));
  }, [maxYear]);

  const handleMonthSelect = useCallback(
    (month: number) => {
      onSelect(month, displayYear);
      setOpen(false);
    },
    [displayYear, onSelect]
  );

  // Check if month is disabled (future months)
  const isMonthDisabled = useCallback(
    (month: number) => {
      if (displayYear > maxMonthYear) return true;
      if (displayYear === maxMonthYear && month > maxMonth) return true;
      return false;
    },
    [displayYear, maxMonth, maxMonthYear]
  );

  // Format display label
  const displayLabel = useMemo(() => {
    return `${MONTH_FULL[selectedMonth]} ${selectedYear}`;
  }, [selectedMonth, selectedYear]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={disabled}
          className={cn(
            "h-8 gap-1.5 rounded-lg border border-slate-200/60 bg-white/70 px-3 text-xs font-medium",
            "text-slate-700 backdrop-blur-sm transition-all duration-200",
            "hover:border-(--memora-navy)/35 hover:bg-(--memora-navy)/5 hover:text-(--memora-navy)",
            "focus-visible:ring-(--memora-navy)/30",
            className
          )}
        >
          {/* Calendar Icon */}
          <svg
            className="h-3.5 w-3.5 text-(--memora-navy)"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span>{displayLabel}</span>
          {/* Dropdown chevron */}
          <svg
            className={cn(
              "h-3 w-3 text-slate-400 transition-transform duration-200",
              open && "rotate-180"
            )}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        ref={contentRef}
        align="end"
        sideOffset={8}
        className={cn(
          "w-56 rounded-xl border-[0.5px] border-white/30 bg-white/80 p-3",
          "shadow-lg shadow-slate-900/5 backdrop-blur-xl",
          "ring-1 ring-slate-200/50"
        )}
      >
        {/* Year Navigation */}
        <div className="mb-3 flex items-center justify-between">
          <YearNavButton
            direction="prev"
            onClick={handlePrevYear}
            disabled={displayYear <= minYear}
          />
          <span className="text-sm font-semibold tracking-tight text-slate-700">
            {displayYear}
          </span>
          <YearNavButton
            direction="next"
            onClick={handleNextYear}
            disabled={displayYear >= maxYear}
          />
        </div>

        {/* Month Grid */}
        <div className="grid grid-cols-4 gap-1.5">
          {MONTHS.map((_, index) => (
            <div key={index} data-month-btn>
              <MonthButton
                month={index}
                year={displayYear}
                selected={index === selectedMonth && displayYear === selectedYear}
                disabled={isMonthDisabled(index)}
                onSelect={handleMonthSelect}
              />
            </div>
          ))}
        </div>

        {/* Quick actions footer */}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
          <button
            onClick={() => {
              const now = new Date();
              onSelect(now.getMonth(), now.getFullYear());
              setOpen(false);
            }}
            className="text-[10px] font-medium text-(--memora-navy) hover:underline"
          >
            Current Month
          </button>
          <span className="text-[9px] text-slate-400">
            Historical data
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
});

export default MonthYearPicker;
