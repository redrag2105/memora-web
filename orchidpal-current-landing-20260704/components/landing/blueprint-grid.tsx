"use client";

import { useMemo } from "react";

const COLS = 12;
const ROWS = 8;

type BlueprintGridProps = {
  className?: string;
  showCrosshairs?: boolean;
  tone?: "cipher" | "industrial";
};

export function BlueprintGrid({
  className = "",
  showCrosshairs = true,
  tone = "cipher",
}: BlueprintGridProps) {
  const lineColor =
    tone === "industrial"
      ? "color-mix(in srgb, white 10%, transparent)"
      : "color-mix(in srgb, var(--color-cipher-3) 12%, transparent)";

  const crosshairClass =
    tone === "industrial" ? "text-white/40" : "text-cipher-3/50";

  const intersections = useMemo(() => {
    const points: { left: string; top: string; key: string }[] = [];
    for (let col = 1; col < COLS; col++) {
      for (let row = 1; row < ROWS; row++) {
        if ((col + row) % 2 === 0) continue;
        points.push({
          left: `${(col / COLS) * 100}%`,
          top: `${(row / ROWS) * 100}%`,
          key: `${col}-${row}`,
        });
      }
    }
    return points;
  }, []);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, ${lineColor} 1px, transparent 1px),
            linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)
          `,
          backgroundSize: `${100 / COLS}% ${100 / ROWS}%`,
        }}
      />

      {showCrosshairs &&
        intersections.map((point) => (
          <span
            key={point.key}
            className={`absolute -translate-x-1/2 -translate-y-1/2 text-[8px] leading-none ${crosshairClass}`}
            style={{ left: point.left, top: point.top }}
          >
            +
          </span>
        ))}
    </div>
  );
}
