"use client";

import { memo } from "react";

interface DashboardHeaderProps {
  title: string;
  subtitle: string;
  greeting?: string;
}

export const DashboardHeader = memo(function DashboardHeader({
  title,
  subtitle,
  greeting,
}: DashboardHeaderProps) {
  return (
    <div style={{ perspective: "800px" }}>
      <h1 className="dash-title font-serif text-3xl font-bold tracking-tight text-ink sm:text-4xl origin-left">
        {greeting ? `${greeting}, ` : ""}{title}
      </h1>
      <p className="dash-subtitle mt-1.5 text-sm font-medium text-ink-light/60">
        {subtitle}
      </p>
    </div>
  );
});
