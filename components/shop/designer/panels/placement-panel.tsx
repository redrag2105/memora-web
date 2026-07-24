"use client";

import { cn } from "@/lib/utils";
import type { EngravingPlacement } from "@/components/shop-3d/ring-studio-config";
import { pressable } from "../constants";

export function PlacementPanel({
  value,
  onChange,
}: {
  value: EngravingPlacement;
  onChange: (placement: EngravingPlacement) => void;
}) {
  return (
    <div className="mx-auto grid max-w-xl grid-cols-2 gap-3.5 pt-4">
      {(
        [
          { id: "outer", label: "Outer Band", hint: "Visible mark" },
          { id: "inner", label: "Inner Band", hint: "Private mark" },
        ] as const
      ).map((opt) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              pressable,
              "rounded-2xl border px-5 py-6 text-left",
              selected
                ? "border-ring-accent/70 bg-ring-primary text-txt-inverse"
                : "border-ring-accent/40 bg-white/50 text-ring-primary hover:border-ring-accent/70",
            )}
          >
            <span className="block font-sans text-base font-medium md:text-lg">
              {opt.label}
            </span>
            <span
              className={cn(
                "mt-1.5 block font-sans text-sm md:text-base",
                selected ? "text-txt-inverse/70" : "text-shop-muted",
              )}
            >
              {opt.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}
