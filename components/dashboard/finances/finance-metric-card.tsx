"use client";

import { memo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================================================
// TYPES
// ============================================================================
interface MetricCardProps {
  label: string;
  value: string;
  change: number;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentClass: string;
  iconBgClass: string;
  isHighlighted?: boolean;
  secondaryText?: string | null;
  secondaryClass?: string | null;
}

// ============================================================================
// CHANGE BADGE
// ============================================================================
function ChangeBadge({ change }: { change: number }) {
  const isPositive = change >= 0;
  const Icon = isPositive ? TrendingUp : TrendingDown;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        isPositive
          ? "bg-[#4a795f]/10 text-[#4a795f]"
          : "bg-red-50 text-red-600"
      )}
    >
      <Icon className="h-3 w-3" />
      {isPositive ? "+" : ""}
      {change}%
    </span>
  );
}

// ============================================================================
// METRIC CARD
// ============================================================================
export const FinanceMetricCard = memo(function FinanceMetricCard({
  label,
  value,
  change,
  icon: Icon,
  accentClass,
  iconBgClass,
  isHighlighted = false,
  secondaryText = null,
  secondaryClass = null,
}: MetricCardProps) {
  return (
    <Card
      className={cn(
        "finance-metric-card anim-entrance border-ink/4 bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl transition-shadow hover:shadow-[0_4px_20px_-4px_rgba(20,40,29,0.1)]",
        isHighlighted && "ring-1 ring-orchid-main/10"
      )}
    >
      <CardContent className="pt-5 pb-5">
        <div className="flex items-start justify-between">
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink-light/70 tracking-wide uppercase">
              {label}
            </p>
            <p
              className={cn(
                "finance-metric-value dashboard-stat-numerals font-bold tracking-tight",
                accentClass,
                isHighlighted ? "text-4xl" : "text-3xl"
              )}
            >
              {value}
            </p>
            <ChangeBadge change={change} />
            {secondaryText && (
              <p className={cn("text-xs text-ink-light/60 mt-1", secondaryClass || "")}>{secondaryText}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-2xl",
              iconBgClass
            )}
          >
            <Icon
              className={cn("h-5 w-5", accentClass)}
              strokeWidth={1.5}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
