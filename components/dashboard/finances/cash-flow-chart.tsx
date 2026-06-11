"use client";

import { memo, useRef, useState, useMemo, useEffect } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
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
import type { CashFlowDataPoint } from "@/types/finance-types";

// ============================================================================
// FORMAT HELPERS
// ============================================================================
const formatVND = (value: number) => {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
  return String(value);
};

// ============================================================================
// CUSTOM TOOLTIP
// ============================================================================
function CashFlowTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string; name: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-ink/[0.06] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-light/60">
        Day {label}
      </p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center gap-2 text-sm">
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="font-medium text-ink-light/80">{entry.name}:</span>
            <span className="font-bold text-ink">
              ₫{entry.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// CUSTOM LEGEND
// ============================================================================
function CashFlowLegend(props: { payload?: Array<{ value: string; color: string }> }) {
  const { payload } = props;
  if (!payload) return null;
  return (
    <div className="flex justify-end gap-4 text-xs font-medium uppercase tracking-wider text-ink-light/70">
      {payload.map((entry, index) => (
        <div key={`item-${index}`} className="flex items-center gap-1.5">
          <div
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          {entry.value}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// CASH FLOW CHART
// ============================================================================
export const CashFlowChart = memo(function CashFlowChart({
  data,
  highlightDay,
}: {
  data: CashFlowDataPoint[];
  highlightDay?: number | null;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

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
        delay: 0.2,
      });
    }, chartRef);

    return () => ctx.revert();
  }, []);

  return (
    <Card
      ref={chartRef}
      className="finance-chart overflow-hidden border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl"
    >
      <CardHeader className="pb-4">
        <CardTitle className="font-serif text-xl font-bold text-ink tracking-tight">
          Cash Flow
        </CardTitle>
        <CardDescription className="text-sm font-medium text-ink-light/60">
          Daily money-in vs money-out this month
        </CardDescription>
      </CardHeader>

      <CardContent className="h-[360px] sm:h-[300px] w-full px-2 sm:px-6 pb-6">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="cashFlowIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8fbf9b" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8fbf9b" stopOpacity={0.06} />
                </linearGradient>
                <linearGradient id="cashFlowOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff6b35" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#ff6b35" stopOpacity={0.06} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                stroke="#0f172a"
                strokeOpacity={0.04}
              />
              {typeof highlightDay === "number" && (
                <ReferenceLine
                  x={highlightDay}
                  stroke="#164e2e"
                  strokeWidth={1}
                  label={{ value: "Today", position: "top", fill: "#164e2e" }}
                />
              )}
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                dy={10}
                ticks={data.map((d) => d.day)}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                tickFormatter={formatVND}
              />
              <Tooltip
                content={<CashFlowTooltip />}
                cursor={{ stroke: "#94a3b8", strokeWidth: 1, strokeDasharray: "4 4" }}
              />
              <Legend content={<CashFlowLegend />} verticalAlign="top" height={36} />
              <Bar
                dataKey="moneyIn"
                name="Money In"
                fill="url(#cashFlowIn)"
                stroke="#4a795f"
                strokeWidth={1}
                radius={[4, 4, 0, 0]}
                barSize={10}
                animationDuration={1000}
              />
              <Bar
                dataKey="moneyOut"
                name="Money Out"
                fill="url(#cashFlowOut)"
                stroke="#ff6b35"
                strokeWidth={1}
                radius={[4, 4, 0, 0]}
                barSize={10}
                animationDuration={1000}
              />
              <Line
                type="monotone"
                dataKey="net"
                name="Net"
                stroke="#164e2e"
                strokeWidth={2}
                dot={false}
                activeDot={{
                  r: 5,
                  fill: "#164e2e",
                  stroke: "#fff",
                  strokeWidth: 2,
                }}
                animationDuration={1200}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
});
