"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { BIO_OPTIONS, type BioOption } from "@/components/shop-3d/ring-studio-config";
import { BIO_ICONS, pressable } from "../constants";
import { EngravingExamples } from "../engraving-examples";

export function PackageChoices({ value, onChange, allowed, priceLabels }: {
  value: BioOption | null;
  onChange: (id: BioOption) => void;
  allowed?: readonly BioOption[];
  priceLabels?: Partial<Record<BioOption, string>>;
}) {
  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {BIO_OPTIONS.filter(({ id }) => !allowed || allowed.includes(id)).map((bio) => {
          const Icon = BIO_ICONS[bio.id];
          const checked = value === bio.id;
          return (
            <li key={bio.id}>
              <button
                type="button"
                aria-pressed={checked}
                onClick={() => onChange(bio.id)}
                className={cn(
                  pressable,
                  "flex w-full items-center gap-4 rounded-2xl border px-5 py-4 text-left",
                  checked
                    ? "border-ring-accent/70 bg-white/75"
                    : "border-ring-accent/35 bg-white/40 hover:border-ring-accent/60",
                )}
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-xl transition-colors",
                    checked
                      ? "bg-ring-primary text-txt-inverse"
                      : "bg-ring-background-warm text-ring-primary",
                  )}
                >
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-sans text-base font-medium text-ring-primary md:text-lg">
                      {bio.label}
                    </span>
                    {priceLabels?.[bio.id] && <span className="font-sans text-sm font-medium text-shop-muted tabular-nums">
                      {priceLabels[bio.id]}
                    </span>}
                  </span>
                  <span className="mt-1 block font-sans text-sm leading-snug text-shop-muted">
                    {bio.description}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                    checked
                      ? "border-ring-accent bg-ring-accent text-ring-secondary"
                      : "border-ring-primary/35",
                  )}
                >
                  {checked && <Check size={15} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {(value === "soundwave" || value === "fingerprint") && (
        <EngravingExamples key={value} kind={value} />
      )}
    </>
  );
}
