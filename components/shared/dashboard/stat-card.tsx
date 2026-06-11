"use client";

import { useRef, useEffect, memo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import gsap from "gsap";

// ============================================================================
// TYPES
// ============================================================================
export interface StatCardData {
  id: string;
  title: string;
  value: string | number;
  change?: {
    value: number;
    type: "increase" | "decrease";
  };
  icon: React.ReactNode;
  iconBg?: string;
}

export interface StatCardProps extends Omit<StatCardData, "id"> {
  className?: string;
  animateOnMount?: boolean;
}

// ============================================================================
// STAT CARD COMPONENT - Props-driven, role-agnostic
// ============================================================================
export const StatCard = memo(function StatCard({
  title,
  value,
  change,
  icon,
  iconBg = "bg-orchid-main/8",
  className,
  animateOnMount = true,
}: StatCardProps) {
  const valueRef = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!valueRef.current || hasAnimated.current || !animateOnMount) return;
    hasAnimated.current = true;

    const element = valueRef.current;

    if (typeof value === "number") {
      // Counter animation for numbers
      const obj = { value: 0 };
      gsap.to(obj, {
        value: value,
        duration: 1.2,
        ease: "power2.out",
        delay: 0.3,
        onUpdate: () => {
          element.textContent = Math.round(obj.value).toLocaleString();
        },
      });
    } else {
      // Clean fade-in countUp for strings with numbers
      const numericPart = parseFloat(value.replace(/[^0-9.]/g, "")) || 0;
      const prefix = value.match(/^[^0-9]*/)?.[0] || "";
      const suffix = value.match(/[0-9.]*(.*)$/)?.[1] || "";
      const obj = { value: 0 };
      gsap.to(obj, {
        value: numericPart,
        duration: 1.2,
        ease: "power2.out",
        delay: 0.3,
        onUpdate: () => {
          const formatted = obj.value.toLocaleString(undefined, {
            minimumFractionDigits: value.includes(".") ? 1 : 0,
            maximumFractionDigits: 1,
          });
          element.textContent = `${prefix}${formatted}${suffix}`;
        },
      });
    }
  }, [value, animateOnMount]);

  return (
    <Card
      className={cn(
        "stat-card dashboard-card border-ink/5 bg-white/70 shadow-sm transition-shadow duration-300 hover:shadow-md",
        className
      )}
    >
      <CardContent className="flex items-start justify-between gap-4 p-6">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ink-light/75">
            {title}
          </p>
          <div className="flex items-baseline gap-2">
            <span
              ref={valueRef}
              className="dashboard-stat-numerals text-2xl font-bold tracking-tight text-ink tabular-nums"
            >
              {typeof value === "number" ? "0" : value}
            </span>
            {change && (
              <span
                className={cn(
                  "flex items-center text-xs font-semibold px-2 py-0.5 rounded-full",
                  change.type === "increase" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                )}
              >
                {change.type === "increase" ? "+" : "-"}
                {Math.abs(change.value)}%
              </span>
            )}
          </div>
        </div>
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-orchid-main", iconBg)}>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
});

// ============================================================================
// STAT ICONS - Reusable icon set
// ============================================================================
export const StatIcons = {
  revenue: (
    <svg className="h-5 w-5 text-orchid-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
    </svg>
  ),
  orders: (
    <svg className="h-5 w-5 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6" />
    </svg>
  ),
  customers: (
    <svg className="h-5 w-5 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  ),
  licenses: (
    <svg className="h-5 w-5 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </svg>
  ),
  plant: (
    <svg className="h-5 w-5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22V8" />
      <path d="M5 12c0-3.5 3-5.5 7-5.5s7 2 7 5.5" />
      <path d="M5 6c0-2.5 3-4 7-4s7 1.5 7 4" />
    </svg>
  ),
  sensor: (
    <svg className="h-5 w-5 text-cyan-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
  alert: (
    <svg className="h-5 w-5 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  expert: (
    <svg className="h-5 w-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
};
