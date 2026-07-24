"use client";

import { cn } from "@/lib/utils";
import {
  GEMSTONE_OPTIONS,
  type StoneOption,
} from "@/components/shop-3d/ring-studio-config";
import { pressable } from "../constants";

export function GemstonePanel({
  value,
  onChange,
}: {
  value: StoneOption;
  onChange: (stone: StoneOption) => void;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-2 pt-4">
      {GEMSTONE_OPTIONS.map((gem) => {
        const selected = value === gem.id;
        return (
          <button
            key={gem.id}
            type="button"
            onClick={() => onChange(gem.id)}
            className={cn(
              pressable,
              "inline-flex items-center gap-2.5 rounded-full border px-5 py-3 font-sans text-sm",
              selected
                ? "border-ring-primary bg-ring-primary text-txt-inverse"
                : "border-ring-accent/40 bg-white/50 text-shop-body hover:border-ring-accent/70",
            )}
          >
            <span
              className="size-4 rounded-full border border-ring-primary/20"
              style={{ backgroundColor: gem.swatch }}
            />
            {gem.label}
          </button>
        );
      })}
    </div>
  );
}
