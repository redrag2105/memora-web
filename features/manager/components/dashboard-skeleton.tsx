"use client";

import { useRef, useEffect } from "react";
import { gsap } from "@/lib/gsap-setup";

// ============================================================================
// BRANDED SKELETON — Warm botanical shimmer
// ============================================================================

function SkeletonPulse({ className }: { className?: string }) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!barRef.current) return;

    const anim = gsap.to(barRef.current, {
      backgroundPosition: "200% 0",
      duration: 1.8,
      ease: "none",
      repeat: -1,
    });

    return () => {
      anim.kill();
    };
  }, []);

  return (
    <div
      ref={barRef}
      className={`rounded-xl ${className ?? ""}`}
      style={{
        background:
          "linear-gradient(90deg, rgba(159,95,128,0.06) 0%, rgba(230,184,162,0.12) 40%, rgba(159,95,128,0.06) 100%)",
        backgroundSize: "200% 100%",
      }}
    />
  );
}

// ============================================================================
// SKELETON CARD
// ============================================================================
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-ink/[0.04] bg-white/80 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <SkeletonPulse className="h-4 w-24" />
        <SkeletonPulse className="h-8 w-8 rounded-full" />
      </div>
      <SkeletonPulse className="h-8 w-32" />
      <SkeletonPulse className="h-3 w-20" />
    </div>
  );
}

// ============================================================================
// SKELETON TABLE ROW
// ============================================================================
function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 py-3.5 px-4">
      <SkeletonPulse className="h-4 w-20" />
      <SkeletonPulse className="h-4 w-28 flex-1" />
      <SkeletonPulse className="h-4 w-32 flex-1" />
      <SkeletonPulse className="h-4 w-16" />
      <SkeletonPulse className="h-5 w-20 rounded-full" />
    </div>
  );
}

// ============================================================================
// FULL DASHBOARD SKELETON
// ============================================================================
export function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Greeting */}
      <div className="space-y-2">
        <SkeletonPulse className="h-8 w-64" />
        <SkeletonPulse className="h-4 w-48" />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      {/* Tab bar */}
      <SkeletonPulse className="h-10 w-96 rounded-lg" />

      {/* Chart */}
      <div className="rounded-2xl border border-ink/[0.04] bg-white/80 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonPulse className="h-5 w-36" />
          <SkeletonPulse className="h-8 w-24 rounded-lg" />
        </div>
        <SkeletonPulse className="h-[260px] w-full rounded-xl" />
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-ink/[0.04] bg-white/80 p-6 space-y-2">
        <SkeletonPulse className="h-5 w-40 mb-4" />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    </div>
  );
}
