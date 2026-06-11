"use client";

import { memo, useRef, useState, useEffect } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";
import { MOCK_TRANSACTIONS } from "@/app/(dashboard)/manager/finances/mock-data";
import type { Transaction } from "@/types/finance-types";
import { cn } from "@/lib/utils";
import type { RevenueByMethod } from "@/types/finance-types";

// ============================================================================
// FORMAT HELPERS
// ============================================================================
const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

// ============================================================================
// CUSTOM TOOLTIP
// ============================================================================
function MethodTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: RevenueByMethod }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-xl border border-ink/[0.06] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-light/60">
        {item.method}
      </p>
      <p className="text-lg font-bold text-ink">{formatVND(item.value)}</p>
      <p className="text-sm font-semibold text-ink-light/60">{item.percentage}%</p>
    </div>
  );
}

// ============================================================================
// REVENUE BY METHOD CHART (PIE)
// ============================================================================
export const RevenueMethodChart = memo(function RevenueMethodChart({
  data,
}: {
  data: RevenueByMethod[];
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
        delay: 0.3,
      });
    }, chartRef);

    return () => ctx.revert();
  }, []);

  return (
    <Card
      ref={chartRef}
      className="finance-chart overflow-hidden border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl"
    >
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg font-bold text-ink tracking-tight">
          Revenue by Method
        </CardTitle>
        <CardDescription className="text-sm font-medium text-ink-light/60">
          PayOS vs COD split
        </CardDescription>
      </CardHeader>

      <CardContent className="h-[360px] sm:h-[300px] w-full px-4 pb-6">
        <div className="flex items-center justify-center gap-8 h-full">
            {/* Pie Chart */}
            <div className="h-[220px] w-[220px]">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                      animationDuration={1000}
                      animationEasing="ease-out"
                      stroke="none"
                    >
                      {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<MethodTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Legend */}
            <div className="flex flex-col gap-4">
              {data.map((item) => (
                <div key={item.method} className="flex items-center gap-3">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">{item.method}</p>
                    <p className="text-xs text-ink-light/60">
                      {formatVND(item.value)} · {item.percentage}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
      </CardContent>
    </Card>
  );
});
