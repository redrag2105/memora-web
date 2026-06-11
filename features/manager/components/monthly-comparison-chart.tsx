"use client";

import { memo, useRef, useEffect, useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";
import { cn } from "@/lib/utils";

// ============================================================================
// MOCK DATA
// ============================================================================
const data = [
  { month: "Sep", revenue: 15000, growth: 12 },
  { month: "Oct", revenue: 22000, growth: 46 },
  { month: "Nov", revenue: 28000, growth: 27 },
  { month: "Dec", revenue: 36000, growth: 28 },
  { month: "Jan", revenue: 32000, growth: -11 },
  { month: "Feb", revenue: 45000, growth: 40 },
];

// ============================================================================
// CUSTOM TOOLTIP
// ============================================================================
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; payload: any }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  const item = payload[0].payload;
  const isPositive = item.growth >= 0;

  return (
    <div className="rounded-xl border border-ink/[0.06] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-light/60">
        {label} Performance
      </p>
      <div className="flex items-end gap-3">
        <span className="text-xl font-bold text-ink">
          {item.revenue.toLocaleString()}₫
        </span>
        <span
          className={cn(
            "mb-1 text-xs font-bold",
            isPositive ? "text-[#4a795f]" : "text-red-500"
          )}
        >
          {isPositive ? "+" : ""}
          {item.growth}%
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// MONTHLY COMPARISON CHART
// ============================================================================
export const MonthlyComparisonChart = memo(function MonthlyComparisonChart({ initialData }: { initialData?: any[] }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const displayData = useMemo(() => {
    if (initialData && initialData.length > 0) return initialData;
    return data;
  }, [initialData]);

  useEffect(() => {
    setMounted(true);
    if (!chartRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from(chartRef.current, {
        opacity: 0,
        y: 20,
        scale: 0.98,
        duration: 0.7,
        ease: "power4.out",
        delay: 0.3, // Slightly delayed after the main chart
      });
    }, chartRef);

    return () => ctx.revert();
  }, []);

  return (
    <Card
      ref={chartRef}
      className="overflow-hidden border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl"
    >
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg font-bold text-ink tracking-tight">
          Monthly Growth
        </CardTitle>
        <CardDescription className="text-sm font-medium text-ink-light/60">
          Revenue comparison last 6 months
        </CardDescription>
      </CardHeader>

      <CardContent className="h-[350px] w-full px-2 sm:px-4 pb-4">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={displayData}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              barSize={32}
              onMouseMove={(state) => {
                if (state.activeTooltipIndex !== undefined) {
                  setHoverIndex(state.activeTooltipIndex);
                } else {
                  setHoverIndex(null);
                }
              }}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                stroke="#0f172a"
                strokeOpacity={0.04}
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
                dy={10}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ fill: "transparent" }}
              />
              <Bar dataKey="revenue" radius={[6, 6, 6, 6]}>
                {displayData.map((entry: any, index: number) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      hoverIndex === index
                        ? "#4a795f" // Active state
                        : index === data.length - 1
                        ? "#4a795f" // Current month
                        : "rgba(74, 121, 95, 0.2)" // Inactive months
                    }
                    className="transition-all duration-300"
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
});
