"use client";

import { cn } from "@/lib/utils";
import type { StudioMaterialOption } from "@/lib/catalog/studio-options";
import { pressable } from "../constants";

export function MaterialPanel({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Pick<StudioMaterialOption, "id" | "label" | "swatch">[];
  onChange: (metalId: string) => void;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center pt-3 pb-1">
      <div className="flex flex-wrap justify-center gap-6 md:gap-7">
        {options.map((metal) => {
          const selected = value === metal.id;
          return (
            <button
              key={metal.id}
              type="button"
              aria-pressed={selected}
              aria-label={metal.label}
              onClick={() => onChange(metal.id)}
              className={cn(pressable, "group flex flex-col items-center gap-2.5")}
            >
              <span
                className={cn(
                  "relative flex size-14 items-center justify-center rounded-full border-2 transition-all duration-400 md:size-16",
                  selected
                    ? "border-ring-accent"
                    : "border-ring-accent/35 group-hover:border-ring-accent/60",
                )}
              >
                <span
                  className="size-10 rounded-full shadow-inner md:size-12"
                  style={{ backgroundColor: metal.swatch }}
                />
              </span>
              <span
                className={cn(
                  "min-h-5 max-w-28 text-center font-sans text-sm tracking-wide md:text-base",
                  selected
                    ? "font-medium text-ring-primary"
                    : "text-shop-muted group-hover:text-ring-primary",
                )}
              >
                {metal.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
