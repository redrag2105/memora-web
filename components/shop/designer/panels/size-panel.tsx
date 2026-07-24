"use client";

import Link from "next/link";
import { ChevronRight, Minus, Plus, Ruler } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SIZE_METRICS,
  SIZE_OPTIONS,
  type RingSize,
} from "@/components/shop-3d/ring-studio-config";
import { pressable } from "../constants";

export function SizePanel({
  value,
  onChange,
}: {
  value: RingSize;
  onChange: (size: RingSize) => void;
}) {
  const sizeIdx = SIZE_OPTIONS.indexOf(value);
  const metrics = SIZE_METRICS[value];

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 pt-2">
      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Decrease size"
          disabled={sizeIdx <= 0}
          onClick={() => onChange(SIZE_OPTIONS[Math.max(0, sizeIdx - 1)])}
          className={cn(
            pressable,
            "flex size-11 items-center justify-center rounded-full border border-ring-accent/45 text-ring-primary hover:border-ring-accent/75 disabled:opacity-30",
          )}
        >
          <Minus size={18} />
        </button>
        <div className="min-w-32 text-center">
          <p className="font-serif text-2xl text-ring-primary">Size {value}</p>
          <p className="mt-1 font-sans text-xs text-shop-muted">
            {metrics.cir} cir. / {metrics.dia} dia.
          </p>
        </div>
        <button
          type="button"
          aria-label="Increase size"
          disabled={sizeIdx >= SIZE_OPTIONS.length - 1}
          onClick={() =>
            onChange(
              SIZE_OPTIONS[Math.min(SIZE_OPTIONS.length - 1, sizeIdx + 1)],
            )
          }
          className={cn(
            pressable,
            "flex size-11 items-center justify-center rounded-full border border-ring-accent/45 text-ring-primary hover:border-ring-accent/75 disabled:opacity-30",
          )}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {SIZE_OPTIONS.map((size) => {
          const selected = value === size;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onChange(size)}
              className={cn(
                pressable,
                "rounded-full border px-4 py-2 font-sans text-sm",
                selected
                  ? "border-ring-primary bg-ring-primary text-txt-inverse"
                  : "border-ring-accent/35 bg-white/50 text-shop-muted hover:border-ring-accent/60 hover:bg-white/80 hover:text-ring-primary",
              )}
            >
              {size}
            </button>
          );
        })}
      </div>

      <Link
        href="/collection"
        className={cn(
          pressable,
          "inline-flex items-center gap-2 rounded-full border border-ring-accent/40 bg-white/50 px-4 py-2.5 font-sans text-sm text-shop-body hover:border-ring-accent/70 hover:text-ring-primary",
        )}
      >
        <Ruler size={16} className="text-ring-accent" />
        Do not know your ring size?
        <ChevronRight size={16} className="text-shop-muted" />
      </Link>
    </div>
  );
}
