"use client";

import { memo } from "react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingCart,
  Users,
  Key,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================================================
// TYPES
// ============================================================================
export interface StatData {
  value: string | number;
  change: number;
}

export interface DashboardStats {
  revenue: StatData;
  orders: StatData;
  customers: StatData;
  licenses: StatData;
}

// ============================================================================
// STAT CONFIG
// ============================================================================
interface StatConfig {
  key: keyof DashboardStats;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentClass: string;
  iconBgClass: string;
  formatValue: (v: string | number) => string;
}

const STAT_CONFIG: StatConfig[] = [
  {
    key: "revenue",
    label: "Total Revenue",
    icon: DollarSign,
    accentClass: "text-orchid-deep",
    iconBgClass: "bg-orchid-main/10",
    formatValue: (v) => String(v),
  },
  {
    key: "orders",
    label: "Orders",
    icon: ShoppingCart,
    accentClass: "text-ink",
    iconBgClass: "bg-ink/[0.06]",
    formatValue: (v) => (typeof v === "number" ? v.toLocaleString() : String(v)),
  },
  {
    key: "customers",
    label: "Customers",
    icon: Users,
    accentClass: "text-[#4a795f]",
    iconBgClass: "bg-[#4a795f]/10",
    formatValue: (v) => (typeof v === "number" ? v.toLocaleString() : String(v)),
  },
  {
    key: "licenses",
    label: "Active Licenses",
    icon: Key,
    accentClass: "text-clay",
    iconBgClass: "bg-clay/15",
    formatValue: (v) => (typeof v === "number" ? v.toLocaleString() : String(v)),
  },
];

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
// STAT CARDS GRID
// ============================================================================
export const StatCards = memo(function StatCards({
  stats,
}: {
  stats: DashboardStats;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {STAT_CONFIG.map((config) => {
        const stat = stats[config.key];
        const Icon = config.icon;

        return (
          <Card
            key={config.key}
            className="stat-card anim-entrance border-ink/4 bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl transition-shadow hover:shadow-[0_4px_20px_-4px_rgba(20,40,29,0.1)]"
          >
            <CardContent className="pt-5 pb-5">
              <div className="flex items-start justify-between">
                <div className="space-y-3">
                  <p className="text-sm font-medium text-ink-light/70 tracking-wide uppercase">
                    {config.label}
                  </p>
                  <p
                    className={cn(
                      "stat-value dashboard-stat-numerals text-3xl font-bold tracking-tight font-din-round tabular-nums",
                      config.accentClass
                    )}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {config.formatValue(stat.value)}
                  </p>
                  <ChangeBadge change={stat.change} />
                </div>
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl",
                    config.iconBgClass
                  )}
                >
                  <Icon
                    className={cn("h-5 w-5", config.accentClass)}
                    strokeWidth={1.5}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
});
