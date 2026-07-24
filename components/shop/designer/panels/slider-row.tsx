"use client";

import { cn } from "@/lib/utils";
import { tw } from "@/lib/ui/bioring-tw";

export function SliderRow({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
  className,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  className?: string;
}) {
  const progress = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("mb-6", className)}>
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <span
          className={cn(
            tw.label,
            "text-[10px] tracking-[0.34em] text-shop-muted md:text-[11px]",
          )}
        >
          {label}
        </span>
        <span className="font-serif text-xl text-ring-primary md:text-2xl">
          {valueLabel}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, var(--color-ring-accent) 0%, var(--color-ring-accent) ${progress}%, color-mix(in srgb, var(--color-ring-accent) 22%, transparent) ${progress}%, color-mix(in srgb, var(--color-ring-accent) 22%, transparent) 100%)`,
        }}
        className={cn(
          "h-2 w-full cursor-pointer appearance-none rounded-full",
          "[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-ring-accent [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_rgba(250,247,242,0.95)]",
          "[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ring-accent",
          "[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-transparent",
        )}
      />
    </div>
  );
}
