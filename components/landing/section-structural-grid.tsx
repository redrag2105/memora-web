"use client";

import { useMemo } from "react";
import { MORPH_COLS, MORPH_ROWS } from "./section-morph-grid";

type SectionStructuralGridProps = {
  className?: string;
};

const LINE_COLOR = "color-mix(in srgb, #B69B7A 12%, transparent)";

export function SectionStructuralGrid({ className = "" }: SectionStructuralGridProps) {
  const intersections = useMemo(() => {
    const points: { left: string; top: string; key: string }[] = [];
    for (let col = 1; col < MORPH_COLS; col++) {
      for (let row = 1; row < MORPH_ROWS; row++) {
        points.push({
          left: `${(col / MORPH_COLS) * 100}%`,
          top: `${(row / MORPH_ROWS) * 100}%`,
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
            linear-gradient(to right, ${LINE_COLOR} 1px, transparent 1px),
            linear-gradient(to bottom, ${LINE_COLOR} 1px, transparent 1px)
          `,
          backgroundSize: `${100 / MORPH_COLS}% ${100 / MORPH_ROWS}%`,
        }}
      />

      {intersections.map((point) => (
        <span
          key={point.key}
          className="absolute -translate-x-1/2 -translate-y-1/2 text-[7px] leading-none text-ring-accent/35"
          style={{ left: point.left, top: point.top }}
        >
          +
        </span>
      ))}
    </div>
  );
}
