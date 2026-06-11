"use client";

import { memo, useRef, useEffect, useState, useMemo } from "react";
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";
import { cn } from "@/lib/utils";
import { format, addMonths, subMonths, getDaysInMonth, startOfMonth, isFuture } from "date-fns";

// ============================================================================
// MOCK DATA GENERATOR
// ============================================================================
const generateData = (date: Date) => {
  const daysInMonth = getDaysInMonth(date);
  const data = [];
  
  // Use a pseudo-random seed based on month to make data consistent per month
  const seed = date.getMonth() + date.getFullYear();
  const random = (min: number, max: number) => {
    const x = Math.sin(seed + data.length) * 10000;
    return Math.floor((x - Math.floor(x)) * (max - min) + min);
  };

  for (let i = 1; i <= daysInMonth; i++) {
    const revenue = random(1200, 2800);
    const orders = random(30, 60);
    
    // Add some organic fluctuation
    const day = {
      day: i,
      revenue: i % 7 === 0 ? revenue * 1.2 : revenue, // Spikes on weekends
      orders: i % 7 === 0 ? orders * 1.15 : orders,
    };
    data.push(day);
  }
  return data;
};

// ============================================================================
// CUSTOM TOOLTIP
// ============================================================================
function CustomTooltip({
  active,
  payload,
  label,
  date,
}: {
  active?: boolean;
  payload?: Array<{
    value: number;
    dataKey: string;
    color: string;
    name: string;
  }>;
  label?: string;
  date: Date;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-ink/[0.06] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-light/60">
        {format(date, "MMM")} {label}, {format(date, "yyyy")}
      </p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center gap-2 text-sm">
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="font-medium text-ink-light/80 capitalize">
              {entry.name}:
            </span>
            <span className="font-bold text-ink">
              {entry.dataKey === "revenue"
                ? `${entry.value.toLocaleString()}₫`
                : entry.value}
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
const CustomLegend = (props: any) => {
  const { payload } = props;
  if (!payload) return null;
  return (
    <div className="flex justify-end gap-4 text-xs font-medium uppercase tracking-wider text-ink-light/70">
      {payload.map((entry: any, index: number) => (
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
};

// ============================================================================
// REVENUE & ORDERS CHART
// ============================================================================
export const RevenueChart = memo(function RevenueChart({ initialData }: { initialData?: any[] }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());

  const chartData = useMemo(() => {
    if (initialData && initialData.length > 0) return initialData;
    return generateData(currentDate);
  }, [currentDate, initialData]);

  const handlePrevMonth = () => setCurrentDate((prev) => subMonths(prev, 1));
  const handleNextMonth = () => {
    const next = addMonths(currentDate, 1);
    if (next <= new Date()) {
        setCurrentDate(next);
    }
  };
  
  // Animate on mount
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

  // Re-animate chart line when data changes
  // Note: Recharts handles this internally usually, but we can add subtle effects if needed.

  return (
    <Card
      ref={chartRef}
      className="overflow-hidden border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl"
    >
      <CardHeader className="flex flex-row items-center justify-between pb-6 pt-6">
        <div className="space-y-1">
          <CardTitle className="font-serif text-xl font-bold text-ink tracking-tight">
            Revenue & Orders Trend
          </CardTitle>
          <CardDescription className="text-sm font-medium text-ink-light/60">
            Historical performance data
          </CardDescription>
        </div>
        
        {/* Date Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePrevMonth}
            className="h-8 w-8 rounded-full border-ink/10 bg-white hover:bg-ink/[0.03] text-ink-light"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <Popover>
            <PopoverTrigger asChild>
              <Button 
                variant="outline" 
                className="flex items-center gap-2 rounded-full border border-ink/10 bg-white px-3 py-1.5 h-8 text-sm font-semibold text-ink shadow-sm hover:bg-ink/[0.03]"
              >
                <CalendarIcon className="h-3.5 w-3.5 text-orchid-main" />
                <span>{format(currentDate, "MMMM yyyy")}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3" align="end">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setCurrentDate(prev => subMonths(prev, 12))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-semibold">{format(currentDate, "yyyy")}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => {
                        const nextYear = addMonths(currentDate, 12);
                        if (nextYear.getFullYear() <= new Date().getFullYear()) {
                            setCurrentDate(nextYear);
                        }
                    }}
                    disabled={addMonths(currentDate, 12).getFullYear() > new Date().getFullYear()}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 12 }).map((_, i) => {
                    const date = new Date(currentDate.getFullYear(), i, 1);
                    const isFuture = date > new Date();
                    const isCurrentMonth = date.getMonth() === new Date().getMonth() && date.getFullYear() === new Date().getFullYear();
                    const isSelected = date.getMonth() === currentDate.getMonth();

                    return (
                      <Button
                        key={i}
                        variant={isSelected ? "default" : "ghost"}
                        className={cn(
                          "h-8 w-full text-xs",
                          isSelected && "bg-orchid-main text-white hover:bg-orchid-deep",
                          isCurrentMonth && !isSelected && "border border-orchid-main/30 text-orchid-main"
                        )}
                        disabled={isFuture}
                        onClick={() => setCurrentDate(date)}
                      >
                        {format(date, "MMM")}
                      </Button>
                    );
                  })}
                </div>
                <Button
                    variant="outline"
                    className="w-full h-8 text-xs mt-1"
                    onClick={() => setCurrentDate(new Date())}
                >
                    Current Month
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="outline"
            size="icon"
            onClick={handleNextMonth}
            disabled={isFuture(addMonths(currentDate, 1))}
            className="h-8 w-8 rounded-full border border-ink/10 bg-white hover:bg-ink/[0.03] text-ink-light disabled:opacity-50"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="h-[350px] w-full px-2 sm:px-6 pb-6">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4a795f" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#4a795f" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                stroke="#0f172a"
                strokeOpacity={0.04}
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                dy={10}
              />
              <YAxis
                yAxisId="left"
                orientation="left"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                tickFormatter={(value) => `${value}`}
                domain={[0, "auto"]}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                domain={[0, "auto"]}
              />
              <Tooltip
                content={<CustomTooltip date={currentDate} />}
                cursor={{ stroke: "#94a3b8", strokeWidth: 1, strokeDasharray: "4 4" }}
              />
              <Legend content={<CustomLegend />} verticalAlign="top" height={36} />
              
              {/* Revenue Area */}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#4a795f"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorRevenue)"
                animationDuration={1000}
                animationEasing="ease-out"
              />
              
              {/* Orders Line */}
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="orders"
                name="Orders"
                stroke="var(--color-orchid-main)"
                strokeWidth={2.5}
                dot={{
                  r: 4,
                  fill: "#ffffff",
                  stroke: "var(--color-orchid-main)",
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 6,
                  fill: "var(--color-orchid-main)",
                  stroke: "#ffffff",
                  strokeWidth: 2,
                }}
                animationDuration={1000}
                animationEasing="ease-out"
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
});
