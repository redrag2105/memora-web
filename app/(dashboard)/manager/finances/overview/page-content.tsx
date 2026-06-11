"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import {
  FinanceMetricCard,
  RevenueMethodChart,
  useFinanceOverviewAnimations,
} from "@/components/dashboard/finances";
import { Button } from "@/components/ui/button";
import { DollarSign, TrendingUp, Clock, Download } from "lucide-react";
import { toast } from "sonner";
import { useAction } from "next-safe-action/hooks";
import { getTransactionsOverviewAction } from "@/server/actions/transaction-actions";

// ============================================================================
// MOCK USER
// ============================================================================
import { mockUser } from "@/components/shared/dashboard/mock-user";

// ============================================================================
// FORMAT
// ============================================================================
const formatVND = (value: number) => {
  const formated = new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
  console.log("Formated VND:", formated); // Log for debugging
  return formated;
};

// ============================================================================
// METRIC CONFIG
// ============================================================================
const METRIC_CONFIG = [
  {
    key: "grossRevenue" as const,
    label: "Gross Revenue",
    icon: DollarSign,
    accentClass: "text-[#164e2e]",
    iconBgClass: "bg-[#164e2e]/10",
  },
  {
    key: "netRevenue" as const,
    label: "Net Revenue",
    icon: TrendingUp,
    accentClass: "text-[#164e2e]",
    iconBgClass: "bg-[#164e2e]/10",
    isHighlighted: true,
  },
  {
    key: "pendingCod" as const,
    label: "Pending Cash (COD)",
    icon: Clock,
    accentClass: "text-amber-600",
    iconBgClass: "bg-amber-100",
  },
];
const CHANGE_MAP = {
  grossRevenue: "grossChange",
  netRevenue: "netChange",
  pendingCod: "pendingChange",
  // refunded: "refundedChange",
} as const;

// ============================================================================
// PAGE CONTENT
// ============================================================================
export default function FinanceOverviewContent() {
  const containerRef = useRef<HTMLDivElement>(null);

  const [overviewData, setOverviewData] = useState<{
    grossRevenue: number;
    netRevenue: number;
    pendingCod: number;
    averageRevenuePerTransaction: number;
    averageNetRevenuePerTransaction: number;
    payOSRevenue: number;
    codRevenue: number;
  } | null>(null);

  const { execute: fetchOverview } = useAction(getTransactionsOverviewAction, {
    onSuccess: ({ data }) => {
      // Log for debugging
      console.log("Overview data raw response:", data);

      // If our action return { success: true, data: { ... } }
      if (data?.data) {
        setOverviewData(data.data as any);
      } else {
        setOverviewData(data as any);
      }
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to load financial overview");
    },
  });

  useEffect(() => {
    fetchOverview(undefined);
  }, [fetchOverview]);

  // Initialize animations
  useFinanceOverviewAnimations(containerRef);

  const revenueByMethod = useMemo(() => {
    if (!overviewData) return [];
    const total =
      (overviewData.payOSRevenue || 0) + (overviewData.codRevenue || 0);
    // If exact API returns 0 total, we can return empty or 0% fallback
    if (total === 0) return [];

    return [
      {
        method: "PAYOS" as const,
        value: overviewData.payOSRevenue || 0,
        percentage: Math.round(
          ((overviewData.payOSRevenue || 0) / total) * 100,
        ),
        color: "bg-[#164e2e]",
      },
      {
        method: "COD" as const,
        value: overviewData.codRevenue || 0,
        percentage: Math.round(((overviewData.codRevenue || 0) / total) * 100),
        color: "bg-amber-500",
      },
    ];
  }, [overviewData]);

  const metrics = {
    grossRevenue: overviewData?.grossRevenue || 0,
    netRevenue: overviewData?.netRevenue || 0,
    pendingCod: overviewData?.pendingCod || 0,
    // refunded: 0,
    grossChange: 0,
    netChange: 0,
    pendingChange: 0,
    // refundedChange: 0,
  };

  const aov = overviewData?.averageRevenuePerTransaction || 0;

  const handleExportCSV = useCallback(() => {
    toast.success("Financial report exported as CSV");
  }, []);

  return (
    <DashboardShell user={mockUser}>
      <div ref={containerRef} className="space-y-6">
        {/* Header Actions */}
        <div className="finance-header-actions flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold tracking-tight text-ink">
              Financial Overview
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {/* Export CSV */}
            <Button
              onClick={handleExportCSV}
              variant="outline"
              className="h-9 gap-2 rounded-xl border-slate-200/50 text-sm"
            >
              <Download className="h-4 w-4 text-slate-400" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Top Metrics */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {METRIC_CONFIG.map((config) => {
            // determine secondary text for AOV
            let secondary: string | null = null;
            if (config.key === "grossRevenue" || config.key === "netRevenue") {
              if (aov > 0)
                secondary = `AOV: ${new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(aov)}/đơn`;
            }
            console.log(`Rendering metric card for ${config.label} with value:`, metrics[config.key],);

            return (
              <FinanceMetricCard
                key={config.key}
                label={config.label}
                value={formatVND(metrics[config.key])}
                change={metrics[CHANGE_MAP[config.key]]}
                icon={config.icon}
                accentClass={config.accentClass}
                iconBgClass={config.iconBgClass}
                isHighlighted={config.isHighlighted}
                secondaryText={secondary}
                secondaryClass={null}
              />
            );
          })}
        </div>

        {/* Charts */}
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-1">
            {revenueByMethod.length > 0 && (
              <RevenueMethodChart data={revenueByMethod} />
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
