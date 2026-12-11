"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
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
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 pt-2">
      <div className="flex items-center justify-center gap-6 md:gap-8">
        <button
          type="button"
          aria-label="Decrease size"
          disabled={sizeIdx <= 0}
          onClick={() => onChange(SIZE_OPTIONS[Math.max(0, sizeIdx - 1)])}
          className={cn(
            pressable,
            "flex size-12 items-center justify-center rounded-full border border-ring-accent/45 text-ring-primary hover:border-ring-accent/75 disabled:opacity-30",
          )}
        >
          <Minus size={20} />
        </button>
        <div className="min-w-36 text-center">
          <p className="font-serif text-3xl text-ring-primary md:text-4xl">
            Size {value}
          </p>
          <p className="mt-1.5 font-sans text-sm text-shop-muted md:text-base">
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
            "flex size-12 items-center justify-center rounded-full border border-ring-accent/45 text-ring-primary hover:border-ring-accent/75 disabled:opacity-30",
          )}
        >
          <Plus size={20} />
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        {SIZE_OPTIONS.map((size) => {
          const selected = value === size;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onChange(size)}
              className={cn(
                pressable,
                "rounded-full border px-5 py-2.5 font-sans text-base",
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
        href="/sizing"
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          pressable,
          "inline-flex items-center gap-2.5 rounded-full border border-ring-accent/40 bg-white/50 px-5 py-3 font-sans text-base text-shop-body hover:border-ring-accent/70 hover:text-ring-primary",
        )}
      >
        <Ruler size={18} className="text-ring-accent" />
        Do not know your ring size?
        <ChevronRight size={18} className="text-shop-muted" />
      </Link>
    </div>
  );
}
