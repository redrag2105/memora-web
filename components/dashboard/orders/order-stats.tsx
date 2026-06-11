"use client";

import { memo, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "@/lib/gsap-setup";
import type { OrderStats } from "@/types/order-types";

// ============================================================================
// ACCENT COLORS — matches Dashboard MetricCard palette
// ============================================================================
const ACCENT = {
  totalOrders: "#06b6d4", // cyan (matches Dashboard "Orders" card)
  revenue: "#9f5f80",     // orchid
  pending: "#f59e0b",     // amber
  delivered: "#059669",   // emerald
};

// ============================================================================
// ICONS — same SVG style as Dashboard MetricCard
// ============================================================================
const Icons = {
  totalOrders: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  revenue: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  pending: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  delivered: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M22 11.08V12a10 10 0 11-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 4L12 14.01l-3-3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  trendUp: (
    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M23 6l-9.5 9.5-5-5L1 18" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 6h6v6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  trendDown: (
    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M23 18l-9.5-9.5-5 5L1 6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 18h6v-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

// ============================================================================
// EASES — matches Dashboard nuclear-dashboard.tsx
// ============================================================================
const EASE_LUXURY = "power4.out";
const EASE_SMOOTH = "power2.inOut";
const EASE_SNAP = "power3.out";

// ============================================================================
// METRIC CARD — identical to Dashboard MetricCard (bubble glassmorphism)
// ============================================================================
interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon: React.ReactNode;
  accentColor: string;
}

const MetricCard = memo(function MetricCard({
  title,
  value,
  change,
  icon,
  accentColor,
}: MetricCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const hasCountAnimated = useRef(false);

  // Bubble hover — press in effect like touching a soap bubble
  const handleMouseEnter = useCallback(() => {
    if (!cardRef.current) return;

    gsap.to(cardRef.current, {
      y: -8,
      scale: 1.02,
      duration: 0.4,
      ease: EASE_LUXURY,
      overwrite: true,
    });

    if (iconRef.current) {
      gsap.to(iconRef.current, {
        y: -4,
        scale: 1.1,
        duration: 0.3,
        ease: "back.out(2)",
        overwrite: true,
      });
    }

    cardRef.current.style.setProperty("--glass-blur", "32px");
    cardRef.current.style.setProperty("--glass-bg", "rgba(255, 255, 255, 0.25)");
    cardRef.current.style.setProperty(
      "--card-shadow",
      "0 20px 60px rgba(0, 0, 0, 0.12), 0 8px 24px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.6)"
    );
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (!cardRef.current) return;

    gsap.to(cardRef.current, {
      y: 0,
      scale: 1,
      duration: 0.25,
      ease: EASE_SNAP,
      overwrite: true,
    });

    if (iconRef.current) {
      gsap.to(iconRef.current, {
        y: 0,
        scale: 1,
        duration: 0.2,
        ease: EASE_SMOOTH,
        overwrite: true,
      });
    }

    cardRef.current.style.setProperty("--glass-blur", "24px");
    cardRef.current.style.setProperty("--glass-bg", "rgba(255, 255, 255, 0.15)");
    cardRef.current.style.setProperty(
      "--card-shadow",
      "0 10px 40px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.5)"
    );
  }, []);

  // Counter animation with snap
  useEffect(() => {
    if (!valueRef.current || hasCountAnimated.current) return;
    hasCountAnimated.current = true;

    const numericValue =
      typeof value === "number"
        ? value
        : parseFloat(value.replace(/[^0-9.]/g, "")) || 0;

    const prefix = typeof value === "string" ? value.match(/^[^0-9]*/)?.[0] || "" : "";
    const isDecimal = String(value).includes(".");

    const obj = { val: 0 };
    gsap.to(obj, {
      val: numericValue,
      duration: 1.4,
      ease: EASE_SNAP,
      delay: 0.6,
      onUpdate: () => {
        if (valueRef.current) {
          valueRef.current.textContent = `${prefix}${obj.val.toLocaleString(undefined, {
            minimumFractionDigits: isDecimal ? 2 : 0,
            maximumFractionDigits: isDecimal ? 2 : 0,
          })}`;
        }
      },
    });
  }, [value]);

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="metric-card relative rounded-3xl cursor-default will-change-transform pt-6"
      style={
        {
          "--glass-blur": "24px",
          "--glass-bg": "rgba(255, 255, 255, 0.15)",
          "--card-shadow":
            "0 10px 40px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.5)",
          background: "var(--glass-bg)",
          backdropFilter: "blur(var(--glass-blur))",
          WebkitBackdropFilter: "blur(var(--glass-blur))",
          border: "1px solid rgba(255, 255, 255, 0.3)",
          boxShadow: "var(--card-shadow)",
          transition: "box-shadow 0.3s ease, background 0.3s ease",
        } as React.CSSProperties
      }
    >
      {/* Floating Icon — Centered at Top (identical to Dashboard) */}
      <div
        ref={iconRef}
        className="absolute -top-5 left-1/2 -translate-x-1/2 z-20 will-change-transform"
      >
        <div
          className="flex h-11 w-11 items-center justify-center rounded-full"
          style={{
            background: `linear-gradient(135deg, ${accentColor}, ${accentColor}cc)`,
            boxShadow: `0 6px 20px ${accentColor}40, 0 2px 8px ${accentColor}30`,
            border: "2px solid rgba(255, 255, 255, 0.4)",
            color: "white",
          }}
        >
          {icon}
        </div>
      </div>

      {/* Inner glow overlay for bubble effect */}
      <div
        className="absolute inset-0 rounded-3xl pointer-events-none"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.3) 0%, transparent 50%, rgba(255,255,255,0.1) 100%)",
        }}
      />

      {/* Card Content */}
      <div className="relative z-10 px-5 pb-5 pt-2 text-center">
        {/* Title */}
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-3">
          {title}
        </p>

        {/* Value */}
        <span
          ref={valueRef}
          className="block text-[28px] font-bold tracking-tight text-ink tabular-nums leading-none mb-2"
        >
          {typeof value === "number" ? "0" : "$0"}
        </span>

        {/* Change Badge */}
        {change !== undefined && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-full",
              change >= 0
                ? "text-emerald-600 bg-emerald-500/15"
                : "text-red-500 bg-red-500/15"
            )}
          >
            {change >= 0 ? Icons.trendUp : Icons.trendDown}
            {Math.abs(change)}%
          </span>
        )}
      </div>
    </div>
  );
});

// ============================================================================
// ORDER STATS GRID — matches Dashboard MetricCard grid layout
// ============================================================================
interface OrderStatsGridProps {
  stats: OrderStats;
}

export const OrderStatsGrid = memo(function OrderStatsGrid({ stats }: OrderStatsGridProps) {
  return (
    <section className="pt-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 gap-y-8">
        <MetricCard
          title="Total Orders"
          value={stats.totalOrders.value}
          change={stats.totalOrders.change}
          icon={Icons.totalOrders}
          accentColor={ACCENT.totalOrders}
        />
        <MetricCard
          title="Revenue"
          value={stats.revenue.value}
          change={stats.revenue.change}
          icon={Icons.revenue}
          accentColor={ACCENT.revenue}
        />
        <MetricCard
          title="Pending"
          value={stats.pending.value}
          change={stats.pending.change}
          icon={Icons.pending}
          accentColor={ACCENT.pending}
        />
        <MetricCard
          title="Delivered"
          value={stats.delivered.value}
          change={stats.delivered.change}
          icon={Icons.delivered}
          accentColor={ACCENT.delivered}
        />
      </div>
    </section>
  );
});
